import Foundation
import Network
import CommonCrypto

/// Ultra-low-latency on-device WebSocket-to-TCP bridge implementing the `net-browserify` protocol
/// on `http://127.0.0.1:25569` so Minecraft Java web clients connect DIRECTLY from the iPhone
/// to Minecraft Java servers with TCP_NODELAY and zero remote cloud proxy hop!
final class LocalDirectProxy {
    static let shared = LocalDirectProxy()
    let port: UInt16 = 25569

    private let queue = DispatchQueue(label: "com.zeysx.localdirectproxy")
    private var listener: NWListener?
    private var pendingSockets: [String: NWConnection] = [:]
    private var activeSessions: [ObjectIdentifier: ClientSession] = [:]

    private init() {}

    func start() {
        queue.async { [weak self] in
            guard let self = self, self.listener == nil else { return }
            let params = NWParameters.tcp
            params.allowLocalEndpointReuse = true
            if let tcpOpts = params.defaultProtocolStack.transportProtocol as? NWProtocolTCP.Options {
                tcpOpts.noDelay = true
            }
            params.requiredLocalEndpoint = NWEndpoint.hostPort(
                host: NWEndpoint.Host.ipv4(.loopback),
                port: NWEndpoint.Port(rawValue: self.port)!
            )

            do {
                let l = try NWListener(using: params)
                l.newConnectionHandler = { [weak self] conn in
                    self?.handleNewClient(conn)
                }
                l.stateUpdateHandler = { [weak self] state in
                    if case .failed = state {
                        self?.listener?.cancel()
                        self?.listener = nil
                    }
                }
                l.start(queue: self.queue)
                self.listener = l
            } catch {
                // Fallback gracefully if port unavailable
            }
        }
    }

    private func handleNewClient(_ conn: NWConnection) {
        let session = ClientSession(conn: conn, proxy: self, queue: queue)
        let id = ObjectIdentifier(session)
        activeSessions[id] = session
        session.onFinished = { [weak self] in
            self?.activeSessions.removeValue(forKey: id)
        }
        session.start()
    }

    func storePendingSocket(_ socket: NWConnection) -> String {
        var bytes = [UInt8](repeating: 0, count: 16)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let token = bytes.map { String(format: "%02x", $0) }.joined()
        pendingSockets[token] = socket
        // Expire unused token after 20s
        queue.asyncAfter(deadline: .now() + 20) { [weak self] in
            if let stale = self?.pendingSockets.removeValue(forKey: token) {
                stale.cancel()
            }
        }
        return token
    }

    func takePendingSocket(token: String) -> NWConnection? {
        return pendingSockets.removeValue(forKey: token)
    }

    static func tcpNoDelayParams() -> NWParameters {
        let params = NWParameters.tcp
        if let tcp = params.defaultProtocolStack.transportProtocol as? NWProtocolTCP.Options {
            tcp.noDelay = true
            tcp.enableKeepalive = true
            tcp.keepaliveIdle = 15
        }
        return params
    }
}

private final class ClientSession {
    private let conn: NWConnection
    private weak var proxy: LocalDirectProxy?
    private let queue: DispatchQueue
    var onFinished: (() -> Void)?

    private var httpBuffer = Data()
    private var wsBuffer = Data()
    private var inWebSocket = false
    private var isPingSocket = false
    private var targetConn: NWConnection?
    private var closed = false
    private var fragOpcode: UInt8 = 0
    private var fragBuffer = Data()

    init(conn: NWConnection, proxy: LocalDirectProxy, queue: DispatchQueue) {
        self.conn = conn
        self.proxy = proxy
        self.queue = queue
    }

    func start() {
        conn.stateUpdateHandler = { [weak self] state in
            switch state {
            case .failed, .cancelled:
                self?.cleanup()
            default:
                break
            }
        }
        conn.start(queue: queue)
        readHTTP()
    }

    private func cleanup() {
        guard !closed else { return }
        closed = true
        targetConn?.cancel()
        targetConn = nil
        conn.cancel()
        onFinished?()
    }

    private func readHTTP() {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self = self, !self.closed else { return }
            if let data = data, !data.isEmpty {
                self.httpBuffer.append(data)
                if self.tryHandleHTTP() {
                    return
                }
            }
            if isComplete || error != nil {
                self.cleanup()
                return
            }
            self.readHTTP()
        }
    }

    private func tryHandleHTTP() -> Bool {
        let sep = Data("\r\n\r\n".utf8)
        guard let headerRange = httpBuffer.range(of: sep) else { return false }

        let headerData = httpBuffer[..<headerRange.lowerBound]
        guard let headerStr = String(data: headerData, encoding: .utf8) else {
            cleanup()
            return true
        }

        let lines = headerStr.components(separatedBy: "\r\n")
        guard let first = lines.first else { cleanup(); return true }
        let parts = first.split(separator: " ")
        guard parts.count >= 2 else { cleanup(); return true }

        let method = String(parts[0]).uppercased()
        let rawTarget = String(parts[1])

        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            if let colon = line.firstIndex(of: ":") {
                let k = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                let v = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
                headers[k] = v
            }
        }

        let contentLength = Int(headers["content-length"] ?? "0") ?? 0
        let bodyStart = headerRange.upperBound
        if httpBuffer.count - bodyStart < contentLength {
            return false // Wait for full HTTP body
        }

        let body = httpBuffer.subdata(in: bodyStart..<(bodyStart + contentLength))
        let remaining = httpBuffer.subdata(in: (bodyStart + contentLength)..<httpBuffer.count)

        // Split path & query
        let comps = URLComponents(string: "http://127.0.0.1" + rawTarget)
        let path = comps?.path ?? rawTarget
        let queryItems = comps?.queryItems ?? []

        // 1. CORS Preflight
        if method == "OPTIONS" {
            sendHTTP(status: "204 No Content", body: Data())
            return true
        }

        // 2. WebSocket Upgrade (/api/vm/net/ping or /api/vm/net/socket)
        if let upgrade = headers["upgrade"]?.lowercased(), upgrade == "websocket",
           let wsKey = headers["sec-websocket-key"] {
            handleWebSocketUpgrade(path: path, queryItems: queryItems, wsKey: wsKey, initialExtra: remaining)
            return true
        }

        // 3. GET health / ping info
        if method == "GET" {
            let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
            let json = "{\"code\":200,\"description\":\"Zeysx iOS Direct TCP Proxy\",\"time\":\(nowMs),\"processingTime\":0.1}"
            sendHTTP(status: "200 OK", contentType: "application/json", body: Data(json.utf8))
            return true
        }

        // 4. POST /api/vm/net/connect
        if method == "POST" && path.hasSuffix("/connect") {
            handleConnectRequest(body: body)
            return true
        }

        sendHTTP(status: "404 Not Found", contentType: "application/json", body: Data("{\"code\":404,\"error\":\"Not found\"}".utf8))
        return true
    }

    private func sendHTTP(status: String, contentType: String? = nil, body: Data) {
        var resp = "HTTP/1.1 \(status)\r\n"
        resp += "Access-Control-Allow-Origin: *\r\n"
        resp += "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
        resp += "Access-Control-Allow-Headers: Content-Type\r\n"
        resp += "Access-Control-Allow-Private-Network: true\r\n"
        resp += "Access-Control-Max-Age: 86400\r\n"
        if let ct = contentType {
            resp += "Content-Type: \(ct)\r\n"
        }
        resp += "Content-Length: \(body.count)\r\n"
        resp += "Connection: close\r\n\r\n"

        var out = Data(resp.utf8)
        out.append(body)
        conn.send(content: out, completion: .contentProcessed { [weak self] _ in
            self?.cleanup()
        })
    }

    private func handleConnectRequest(body: Data) {
        guard let obj = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
              let host = obj["host"] as? String, !host.isEmpty else {
            sendHTTP(status: "400 Bad Request", contentType: "application/json", body: Data("{\"code\":400,\"error\":\"Missing host\"}".utf8))
            return
        }

        let portVal: Int
        if let p = obj["port"] as? Int {
            portVal = p
        } else if let ps = obj["port"] as? String, let p = Int(ps) {
            portVal = p
        } else {
            portVal = 25565
        }

        guard portVal > 0 && portVal <= 65535,
              let nwPort = NWEndpoint.Port(rawValue: UInt16(portVal)) else {
            sendHTTP(status: "400 Bad Request", contentType: "application/json", body: Data("{\"code\":400,\"error\":\"Invalid port\"}".utf8))
            return
        }

        let target = NWConnection(
            host: NWEndpoint.Host(host),
            port: nwPort,
            using: LocalDirectProxy.tcpNoDelayParams()
        )

        var responded = false
        let timeoutWork = DispatchWorkItem { [weak self] in
            guard !responded else { return }
            responded = true
            target.cancel()
            self?.sendHTTP(
                status: "504 Gateway Timeout",
                contentType: "application/json",
                body: Data("{\"code\":504,\"error\":\"Socket timed out connecting to \(host):\(portVal)\"}".utf8)
            )
        }
        queue.asyncAfter(deadline: .now() + 8.0, execute: timeoutWork)

        target.stateUpdateHandler = { [weak self] state in
            guard let self = self, !responded else { return }
            switch state {
            case .ready:
                responded = true
                timeoutWork.cancel()
                guard let proxy = self.proxy else { target.cancel(); return }
                let token = proxy.storePendingSocket(target)
                let escapedHost = host.replacingOccurrences(of: "\"", with: "")
                let json = "{\"token\":\"\(token)\",\"remote\":{\"address\":\"\(escapedHost)\",\"port\":\(portVal),\"family\":\"IPv4\"}}"
                self.sendHTTP(status: "200 OK", contentType: "application/json", body: Data(json.utf8))
            case .failed(let err):
                responded = true
                timeoutWork.cancel()
                target.cancel()
                let msg = err.localizedDescription.replacingOccurrences(of: "\"", with: "'")
                self.sendHTTP(
                    status: "502 Bad Gateway",
                    contentType: "application/json",
                    body: Data("{\"code\":502,\"error\":\"Socket error: \(msg)\"}".utf8)
                )
            default:
                break
            }
        }
        target.start(queue: queue)
    }

    // MARK: - WebSocket RFC 6455
    private func handleWebSocketUpgrade(path: String, queryItems: [URLQueryItem], wsKey: String, initialExtra: Data) {
        let accept = Self.webSocketAccept(for: wsKey)
        let handshake =
            "HTTP/1.1 101 Switching Protocols\r\n" +
            "Upgrade: websocket\r\n" +
            "Connection: Upgrade\r\n" +
            "Sec-WebSocket-Accept: \(accept)\r\n\r\n"

        if path.hasSuffix("/ping") {
            isPingSocket = true
        } else if path.hasSuffix("/socket") {
            guard let token = queryItems.first(where: { $0.name == "token" })?.value,
                  let target = proxy?.takePendingSocket(token: token) else {
                sendHTTP(status: "404 Not Found", contentType: "text/plain", body: Data("Unknown token".utf8))
                return
            }
            self.targetConn = target
        } else {
            sendHTTP(status: "404 Not Found", contentType: "text/plain", body: Data("Unknown WS path".utf8))
            return
        }

        inWebSocket = true
        wsBuffer = initialExtra

        conn.send(content: Data(handshake.utf8), completion: .contentProcessed { [weak self] err in
            guard let self = self, err == nil, !self.closed else {
                self?.cleanup()
                return
            }
            if let target = self.targetConn {
                self.attachTarget(target)
            }
            self.processWSFrames()
            self.readWS()
        })
    }

    private func attachTarget(_ target: NWConnection) {
        target.stateUpdateHandler = { [weak self] state in
            guard let self = self, !self.closed else { return }
            switch state {
            case .failed(let err):
                self.sendWSFrame(opcode: 0x1, payload: Data("proxy-shutdown:Server error: \(err.localizedDescription)".utf8))
                self.cleanup()
            case .cancelled:
                self.cleanup()
            default:
                break
            }
        }
        readFromTarget(target)
    }

    private func readFromTarget(_ target: NWConnection) {
        target.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self = self, !self.closed else { return }
            if let data = data, !data.isEmpty {
                self.sendWSFrame(opcode: 0x2, payload: data)
            }
            if isComplete || error != nil {
                self.sendWSFrame(opcode: 0x1, payload: Data("proxy-shutdown:Minecraft server closed the connection.".utf8))
                self.sendWSFrame(opcode: 0x8, payload: Data())
                self.cleanup()
                return
            }
            self.readFromTarget(target)
        }
    }

    private func readWS() {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self = self, !self.closed else { return }
            if let data = data, !data.isEmpty {
                self.wsBuffer.append(data)
                self.processWSFrames()
            }
            if isComplete || error != nil {
                self.cleanup()
                return
            }
            self.readWS()
        }
    }

    private func processWSFrames() {
        while wsBuffer.count >= 2 && !closed {
            let b0 = wsBuffer[wsBuffer.startIndex]
            let b1 = wsBuffer[wsBuffer.startIndex + 1]
            let fin = (b0 & 0x80) != 0
            let opcode = b0 & 0x0F
            let masked = (b1 & 0x80) != 0
            var payloadLen = UInt64(b1 & 0x7F)
            var offset = 2

            if payloadLen == 126 {
                guard wsBuffer.count >= 4 else { return }
                let hi = UInt64(wsBuffer[wsBuffer.startIndex + 2])
                let lo = UInt64(wsBuffer[wsBuffer.startIndex + 3])
                payloadLen = (hi << 8) | lo
                offset = 4
            } else if payloadLen == 127 {
                guard wsBuffer.count >= 10 else { return }
                payloadLen = 0
                for i in 0..<8 {
                    payloadLen = (payloadLen << 8) | UInt64(wsBuffer[wsBuffer.startIndex + 2 + i])
                }
                offset = 10
            }

            let maskLen = masked ? 4 : 0
            let totalLen = offset + maskLen + Int(payloadLen)
            guard wsBuffer.count >= totalLen else { return }

            var maskKey: [UInt8] = [0, 0, 0, 0]
            if masked {
                for i in 0..<4 {
                    maskKey[i] = wsBuffer[wsBuffer.startIndex + offset + i]
                }
                offset += 4
            }

            var payload = wsBuffer.subdata(in: (wsBuffer.startIndex + offset)..<(wsBuffer.startIndex + totalLen))
            wsBuffer.removeSubrange(wsBuffer.startIndex..<(wsBuffer.startIndex + totalLen))

            if masked && !payload.isEmpty {
                let count = payload.count
                payload.withUnsafeMutableBytes { rawBuf in
                    guard let ptr = rawBuf.baseAddress?.assumingMemoryBound(to: UInt8.self) else { return }
                    for i in 0..<count {
                        ptr[i] ^= maskKey[i & 3]
                    }
                }
            }

            // Control frames
            if opcode == 0x8 { // Close
                sendWSFrame(opcode: 0x8, payload: Data())
                cleanup()
                return
            } else if opcode == 0x9 { // Ping
                sendWSFrame(opcode: 0xA, payload: payload)
                continue
            } else if opcode == 0xA { // Pong
                continue
            }

            // Data frames (handle fragmentation)
            let effOpcode: UInt8
            if opcode == 0x0 {
                fragBuffer.append(payload)
                if !fin { continue }
                effOpcode = fragOpcode
                payload = fragBuffer
                fragBuffer.removeAll(keepingCapacity: true)
            } else if !fin {
                fragOpcode = opcode
                fragBuffer = payload
                continue
            } else {
                effOpcode = opcode
            }

            handleWSMessage(opcode: effOpcode, payload: payload)
        }
    }

    private func handleWSMessage(opcode: UInt8, payload: Data) {
        if opcode == 0x1, let text = String(data: payload, encoding: .utf8) {
            if text.hasPrefix("ping:") {
                let id = text.dropFirst(5)
                let reply = isPingSocket ? "pong:\(id):0.1" : "pong:\(id)"
                sendWSFrame(opcode: 0x1, payload: Data(reply.utf8))
                return
            }
            targetConn?.send(content: payload, completion: .contentProcessed { _ in })
        } else if opcode == 0x2 {
            targetConn?.send(content: payload, completion: .contentProcessed { _ in })
        }
    }

    private func sendWSFrame(opcode: UInt8, payload: Data) {
        guard !closed else { return }
        var frame = Data()
        frame.append(0x80 | opcode)
        let len = payload.count
        if len < 126 {
            frame.append(UInt8(len))
        } else if len <= 65535 {
            frame.append(126)
            frame.append(UInt8((len >> 8) & 0xFF))
            frame.append(UInt8(len & 0xFF))
        } else {
            frame.append(127)
            let len64 = UInt64(len)
            for shift in stride(from: 56, through: 0, by: -8) {
                frame.append(UInt8((len64 >> shift) & 0xFF))
            }
        }
        frame.append(payload)
        conn.send(content: frame, completion: .contentProcessed { _ in })
    }

    private static func webSocketAccept(for key: String) -> String {
        let combined = key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        let data = Data(combined.utf8)
        var digest = [UInt8](repeating: 0, count: Int(CC_SHA1_DIGEST_LENGTH))
        data.withUnsafeBytes { bytes in
            _ = CC_SHA1(bytes.baseAddress, CC_LONG(data.count), &digest)
        }
        return Data(digest).base64EncodedString()
    }
}

import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        // Start on-device Direct TCP Proxy (127.0.0.1:25569) for zero-hop low-ms Minecraft connections!
        LocalDirectProxy.shared.start()

        let win = UIWindow(frame: UIScreen.main.bounds)
        win.rootViewController = LauncherViewController()
        win.makeKeyAndVisible()
        self.window = win
        return true
    }
    func applicationWillEnterForeground(_ application: UIApplication) {
        LocalDirectProxy.shared.start()
    }
}

final class LocalWebSchemeHandler: NSObject, WKURLSchemeHandler {
    private let webRootURL: URL

    init(webRootURL: URL) {
        self.webRootURL = webRootURL
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let reqURL = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(NSError(domain: "Zeysx", code: 400))
            return
        }

        var path = reqURL.path
        if path.isEmpty || path == "/" {
            path = "/index.html"
        }
        let cleanRel = path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let fileURL = webRootURL.appendingPathComponent(cleanRel).standardizedFileURL

        guard fileURL.path.hasPrefix(webRootURL.standardizedFileURL.path),
              let data = try? Data(contentsOf: fileURL) else {
            let notFound = HTTPURLResponse(
                url: reqURL,
                statusCode: 404,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain"]
            )!
            urlSchemeTask.didReceive(notFound)
            urlSchemeTask.didReceive(Data("Not Found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let mime = Self.mimeType(for: fileURL.pathExtension.lowercased())
        let response = HTTPURLResponse(
            url: reqURL,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Cache-Control": "no-cache"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private static func mimeType(for ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "ico": return "image/x-icon"
        case "wasm": return "application/wasm"
        default: return "application/octet-stream"
        }
    }
}

final class LauncherViewController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var launcherWebView: WKWebView!
    private var gameWebView: WKWebView?
    private var floatingBackButton: UIButton?
    private var loadingSpinner: UIActivityIndicatorView?

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.03, green: 0.04, blue: 0.08, alpha: 1.0)

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.userContentController.add(self, name: "zeysxNative")

        if let webRoot = Bundle.main.url(forResource: "web", withExtension: nil) {
            let handler = LocalWebSchemeHandler(webRootURL: webRoot)
            config.setURLSchemeHandler(handler, forURLScheme: "zeysx")
        }

        launcherWebView = WKWebView(frame: view.bounds, configuration: config)
        launcherWebView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        launcherWebView.uiDelegate = self
        launcherWebView.navigationDelegate = self
        launcherWebView.isOpaque = false
        launcherWebView.backgroundColor = view.backgroundColor
        launcherWebView.scrollView.bounces = false
        launcherWebView.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(launcherWebView)

        if let url = URL(string: "zeysx://local/index.html") {
            launcherWebView.load(URLRequest(url: url))
        }
    }

    // Receive JS bridge calls from Zeysx Launcher UI
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "zeysxNative",
              let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }

        if action == "openGame",
           let urlStr = body["url"] as? String,
           let url = URL(string: urlStr) {
            DispatchQueue.main.async { [weak self] in
                self?.presentGameWebView(url: url)
            }
        } else if action == "closeGame" {
            DispatchQueue.main.async { [weak self] in
                self?.dismissGameWebView()
            }
        }
    }

    private func presentGameWebView(url: URL) {
        dismissGameWebView()

        let gConfig = WKWebViewConfiguration()
        gConfig.allowsInlineMediaPlayback = true
        gConfig.mediaTypesRequiringUserActionForPlayback = []
        gConfig.defaultWebpagePreferences.allowsContentJavaScript = true
        gConfig.websiteDataStore = .default()

        let gWeb = WKWebView(frame: view.bounds, configuration: gConfig)
        gWeb.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        gWeb.uiDelegate = self
        gWeb.navigationDelegate = self
        gWeb.backgroundColor = .black
        gWeb.scrollView.bounces = false
        gWeb.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(gWeb)
        self.gameWebView = gWeb

        let spinner = UIActivityIndicatorView(style: .large)
        spinner.color = UIColor(red: 0.20, green: 0.83, blue: 0.60, alpha: 1.0)
        spinner.center = view.center
        spinner.autoresizingMask = [.flexibleLeftMargin, .flexibleRightMargin, .flexibleTopMargin, .flexibleBottomMargin]
        spinner.startAnimating()
        view.addSubview(spinner)
        self.loadingSpinner = spinner

        // Sleek floating draggable "◀ Zeysx" pill to return to Launcher anytime
        let backBtn = UIButton(type: .system)
        backBtn.setTitle("◀ Zeysx", for: .normal)
        backBtn.setTitleColor(.white, for: .normal)
        backBtn.titleLabel?.font = UIFont.boldSystemFont(ofSize: 12)
        backBtn.backgroundColor = UIColor(red: 0.05, green: 0.08, blue: 0.16, alpha: 0.82)
        backBtn.layer.cornerRadius = 15
        backBtn.layer.borderWidth = 1
        backBtn.layer.borderColor = UIColor(red: 0.20, green: 0.83, blue: 0.60, alpha: 0.75).cgColor
        backBtn.frame = CGRect(x: 14, y: 44, width: 84, height: 30)
        backBtn.addTarget(self, action: #selector(onTapBackToLauncher), for: .touchUpInside)

        let pan = UIPanGestureRecognizer(target: self, action: #selector(handleDragBackButton(_:)))
        backBtn.addGestureRecognizer(pan)

        view.addSubview(backBtn)
        self.floatingBackButton = backBtn

        gWeb.load(URLRequest(url: url))
    }

    @objc private func onTapBackToLauncher() {
        dismissGameWebView()
    }

    @objc private func handleDragBackButton(_ gesture: UIPanGestureRecognizer) {
        guard let btn = floatingBackButton else { return }
        let translation = gesture.translation(in: view)
        var cx = btn.center.x + translation.x
        var cy = btn.center.y + translation.y
        cx = max(btn.bounds.width / 2 + 8, min(view.bounds.width - btn.bounds.width / 2 - 8, cx))
        cy = max(btn.bounds.height / 2 + 20, min(view.bounds.height - btn.bounds.height / 2 - 20, cy))
        btn.center = CGPoint(x: cx, y: cy)
        gesture.setTranslation(.zero, in: view)
    }

    private func dismissGameWebView() {
        loadingSpinner?.removeFromSuperview()
        loadingSpinner = nil
        floatingBackButton?.removeFromSuperview()
        floatingBackButton = nil
        gameWebView?.stopLoading()
        gameWebView?.removeFromSuperview()
        gameWebView = nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if webView === gameWebView {
            loadingSpinner?.stopAnimating()
            loadingSpinner?.removeFromSuperview()
            loadingSpinner = nil
        }
    }

    // Handle target="_blank" popups
    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url {
            if webView === gameWebView {
                webView.load(URLRequest(url: url))
            } else {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
            }
        }
        return nil
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = UIAlertController(title: "Zeysx Launcher", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Tamam", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (Bool) -> Void
    ) {
        let alert = UIAlertController(title: "Zeysx Launcher", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "İptal", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Evet", style: .destructive) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}

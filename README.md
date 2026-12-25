# Zeysx Launcher — Minecraft Web & iOS (.IPA)

**Zeysx Launcher**, AesirMC tarzında doğrudan web tarayıcısından (kurulum gerektirmeden) ve **iOS `.ipa`** uygulaması üzerinden oynanabilen, sıfır harici bağımlılıklı 3D WebGL Minecraft Launcher projesidir.

## İçerdiği Oyun Modları
- **Towny**: Kasaba meydanı, `/town claim` ile arazi sahiplenme, otomatik vergi geliri, maden cevherleri ve dinamik gece/gündüz döngüsü.
- **Skyblock**: Gökyüzü başlangıç adası, gerçek çalışan **Su + Lav Kırıktaş Jeneratörü**, komşu elmas/kum/obsidyen adaları ve canlı Ada Seviyesi sistemi.
- **Minigame**: Kronometreli **Lav Parkuru** (checkpoint ve rekor kaydı) + hareketli hedeflerle **PvP Arenası**.
- **Faction**: Obsidyen klan kalesi, savaş alanı, **gerçek patlayan TNT baskın fiziği**, düşman kalesi ganimet sandıkları ve muhafız botları.
- **Web İstemci Bağlantısı**: İsteğe bağlı olarak AesirMC Web, EaglercraftX veya kendi harici web sunucu adresini doğrudan launcher içinden açma desteği.

## Web Üzerinden Çalıştırma (Yerel)
```bash
cd web
python3 -m http.server 8080
```
Tarayıcıdan `http://localhost:8080` adresini açın.

## iOS `.ipa` Derleme
`.github/workflows/build-ipa.yml` dosyası GitHub Actions `macos-latest` üzerinde Xcode + XcodeGen kullanarak gerçek, imzasız **`ZeysxLauncher.ipa`** (arm64) dosyasını otomatik derler.
Oluşan `.ipa` dosyasını iPhone/iPad'e **AltStore**, **SideStore**, **Sideloadly**, **TrollStore** veya **ESign** ile yükleyebilirsiniz.

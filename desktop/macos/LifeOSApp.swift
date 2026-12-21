import Cocoa
import WebKit

final class LifeOSAppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKDownloadDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!
    private var serverProcess: Process?
    private let port = 8787
    private var baseURL: URL { URL(string: "http://127.0.0.1:\(port)")! }

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenus()
        setupWindow()
        ensureServerRunning { [weak self] in
            guard let self = self else { return }
            DispatchQueue.main.async {
                self.webView.load(URLRequest(url: self.baseURL))
            }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let proc = serverProcess, proc.isRunning {
            proc.terminate()
        }
    }

    private func setupMenus() {
        let mainMenu = NSMenu()

        // App Menu
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About LifeOS", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Hide LifeOS", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit LifeOS", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu

        // Edit Menu (enables Cmd+C/V/X/A inside web inputs)
        let editMenuItem = NSMenuItem()
        mainMenu.addItem(editMenuItem)
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(NSMenuItem.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenuItem.submenu = editMenu

        // View Menu
        let viewMenuItem = NSMenuItem()
        mainMenu.addItem(viewMenuItem)
        let viewMenu = NSMenu(title: "View")
        viewMenu.addItem(withTitle: "Reload Dashboard", action: #selector(reloadWebView), keyEquivalent: "r")
        viewMenu.addItem(withTitle: "Open in Default Browser", action: #selector(openInBrowser), keyEquivalent: "o")
        viewMenuItem.submenu = viewMenu

        NSApp.mainMenu = mainMenu
    }

    private func setupWindow() {
        let frame = NSRect(x: 0, y: 0, width: 1420, height: 920)
        window = NSWindow(
            contentRect: frame,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "LifeOS — Personal Admin & Wealth Dashboard"
        window.minSize = NSSize(width: 420, height: 640)
        window.backgroundColor = NSColor(calibratedRed: 0.84, green: 0.81, blue: 0.75, alpha: 1.0)
        window.center()

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")

        webView = WKWebView(frame: frame, configuration: config)
        webView.navigationDelegate = self
        webView.autoresizingMask = [.width, .height]
        webView.loadHTMLString(
            """
            <!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#d7cec0;font-family:-apple-system,sans-serif;color:#1a1917;">
              <div style="text-align:center;padding:28px 36px;border-radius:26px;background:rgba(255,253,248,0.72);border:1px solid rgba(255,255,255,0.85);">
                <div style="font-size:20px;font-weight:600;margin-bottom:6px;">Starting LifeOS…</div>
                <div style="font-size:13px;color:#57514a;">Warming up your private local SQLite workspace</div>
              </div>
            </body></html>
            """,
            baseURL: nil
        )

        window.contentView = webView
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func reloadWebView() {
        webView.reload()
    }

    @objc private func openInBrowser() {
        NSWorkspace.shared.open(baseURL)
    }

    private func checkHealth(completion: @escaping (Bool) -> Void) {
        let url = baseURL.appendingPathComponent("health")
        var req = URLRequest(url: url)
        req.timeoutInterval = 0.6
        URLSession.shared.dataTask(with: req) { _, resp, _ in
            if let http = resp as? HTTPURLResponse, http.statusCode == 200 {
                completion(true)
            } else {
                completion(false)
            }
        }.resume()
    }

    private func locateServerScript() -> (script: String, dataDir: String)? {
        let fm = FileManager.default
        // 1. Prefer project root if app is still inside desktop/macos/
        let bundleDir = Bundle.main.bundleURL.deletingLastPathComponent()
        let repoRoot = bundleDir.deletingLastPathComponent().deletingLastPathComponent()
        let repoServer = repoRoot.appendingPathComponent("server.py").path
        if fm.fileExists(atPath: repoServer) {
            return (repoServer, repoRoot.appendingPathComponent("data").path)
        }
        // 2. Otherwise use standalone bundled copy inside LifeOS.app/Contents/Resources/app/
        if let resURL = Bundle.main.resourceURL {
            let bundled = resURL.appendingPathComponent("app/server.py").path
            if fm.fileExists(atPath: bundled) {
                let appSupport = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
                let dataDir = appSupport.appendingPathComponent("LifeOS").path
                return (bundled, dataDir)
            }
        }
        return nil
    }

    private func ensureServerRunning(onReady: @escaping () -> Void) {
        checkHealth { [weak self] alive in
            guard let self = self else { return }
            if alive {
                onReady()
                return
            }
            guard let loc = self.locateServerScript() else {
                DispatchQueue.main.async {
                    self.webView.loadHTMLString("<h2>LifeOS server.py not found inside app bundle.</h2>", baseURL: nil)
                }
                return
            }

            let proc = Process()
            proc.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
            proc.arguments = [loc.script]
            var env = ProcessInfo.processInfo.environment
            env["LIFEOS_HOST"] = "0.0.0.0"
            env["LIFEOS_PORT"] = "\(self.port)"
            env["LIFEOS_DATA_DIR"] = loc.dataDir
            proc.environment = env
            do {
                try proc.run()
                self.serverProcess = proc
            } catch {
                DispatchQueue.main.async {
                    self.webView.loadHTMLString("<h2>Failed to start Python server: \(error.localizedDescription)</h2>", baseURL: nil)
                }
                return
            }

            func poll(_ tries: Int) {
                self.checkHealth { ok in
                    if ok || tries <= 0 {
                        onReady()
                    } else {
                        DispatchQueue.global().asyncAfter(deadline: .now() + 0.25) {
                            poll(tries - 1)
                        }
                    }
                }
            }
            poll(25)
        }
    }

    // Handle file downloads (JSON backup export) cleanly on macOS 11.3+
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let downloads = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first!
        completionHandler(downloads.appendingPathComponent(suggestedFilename))
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = LifeOSAppDelegate()
app.delegate = delegate
app.run()

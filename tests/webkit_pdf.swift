// Imprimeix a PDF amb el WebKit del sistema (el de Safari), A4 i marges per defecte.
// Us: webkit_pdf URL DIR nom1 js1 [nom2 js2 ...]   (Playwright nomes sap fer PDF amb Chromium)
import Cocoa
import WebKit
let a = CommandLine.arguments
final class D: NSObject, WKNavigationDelegate {
    let w: WKWebView, f: NSWindow; var i = 3
    override init() {
        let r = NSRect(x: 0, y: 0, width: 900, height: 1200)
        w = WKWebView(frame: r); f = NSWindow(contentRect: r, styleMask: [.borderless], backing: .buffered, defer: false)
        super.init(); f.contentView = w; w.navigationDelegate = self
        w.load(URLRequest(url: URL(string: a[1])!))
    }
    func webView(_ v: WKWebView, didFinish n: WKNavigation!) { DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { self.seguent() } }
    func seguent() {
        if i + 1 >= a.count { exit(0) }
        let nom = a[i], js = a[i + 1]; i += 2
        w.evaluateJavaScript(js) { _, e in
            if let e = e { print("ERROR", nom, e); exit(1) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
                let p = NSPrintInfo()
                p.paperSize = NSSize(width: 595.28, height: 841.89)
                (p.leftMargin, p.rightMargin, p.topMargin, p.bottomMargin) = (18, 18, 18, 18)      // com Safari
                p.jobDisposition = .save
                p.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = URL(fileURLWithPath: a[2] + "/" + nom + ".pdf")
                let o = self.w.printOperation(with: p)
                o.showsPrintPanel = false; o.showsProgressPanel = false; o.view?.frame = self.w.bounds
                o.runModal(for: self.f, delegate: self, didRun: #selector(self.fet(_:ok:c:)), contextInfo: nil)
            }
        }
    }
    @objc func fet(_ o: NSPrintOperation, ok: Bool, c: UnsafeMutableRawPointer?) { if !ok { print("ERROR print"); exit(1) }; DispatchQueue.main.async { self.seguent() } }
}
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let d = D(); app.run()

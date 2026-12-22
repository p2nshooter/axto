// QR codes for the wallet chooser (dompet-klien.mjs), served as /qr.js and loaded only when the chooser shows one.
import qrcode from 'qrcode-generator';
window.__qr = { qrcode };

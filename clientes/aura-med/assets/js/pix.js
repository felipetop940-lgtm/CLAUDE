/* Pix "copia e cola" (BR Code / EMV) para o modo pix_manual: valor e identificador já preenchidos */
window.PixBR = (function () {
  function f(id, v) { v = String(v); return id + (v.length < 10 ? "0" : "") + v.length + v; }
  function clean(s, max) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, max).trim();
  }
  function crc16(s) {
    var crc = 0xffff;
    for (var i = 0; i < s.length; i++) {
      crc ^= s.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }
  function payload(o) {
    var txid = String(o.txid || "***").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
    var p = f("00", "01") +
      f("26", f("00", "br.gov.bcb.pix") + f("01", o.chave.trim())) +
      f("52", "0000") + f("53", "986") +
      (o.valor ? f("54", Number(o.valor).toFixed(2)) : "") +
      f("58", "BR") + f("59", clean(o.nome, 25) || "RECEBEDOR") + f("60", clean(o.cidade, 15) || "BRASIL") +
      f("62", f("05", txid)) + "6304";
    return p + crc16(p);
  }
  return { payload: payload, crc16: crc16 };
})();

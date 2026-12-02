/* Arquivo ISO 9001 · Gestão de Docagens Gávea → Google Drive (Drive compartilhado "Projeto" › App's)
   Publicar: Implantar › Nova implantação › App da Web · Executar como: eu · Quem pode acessar: Qualquer pessoa.
   Em Configurações do projeto › Propriedades do script, crie TOKEN com o mesmo valor salvo no app (Gestão › Arquivo ISO › Configurar Drive). */
const RAIZ = "1FHvlLEUdGSy5eLe7f4OPT-yy478xFN73";      // App's
const OBSOLETOS = "1OoXPVDyPGQsT6TlW9AYR2HPtiJKOrKBF"; // App's › 99_OBSOLETOS

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    const tk = PropertiesService.getScriptProperties().getProperty("TOKEN") || (typeof TOKEN !== "undefined" ? TOKEN : "");
    if (!tk || p.token !== tk) return saida({ ok: false, erro: "token inválido" });
    let pasta = DriveApp.getFolderById(RAIZ);
    (p.pasta || []).forEach(function (n) {
      n = String(n).replace(/[\\/:*?"<>|]/g, "-").trim();
      const it = pasta.getFoldersByName(n);
      pasta = it.hasNext() ? it.next() : pasta.createFolder(n);
    });
    // revisão anterior do mesmo registro vai para 99_OBSOLETOS (ISO 9001, 7.5.3)
    const obs = DriveApp.getFolderById(OBSOLETOS);
    const fs = pasta.getFiles();
    while (fs.hasNext()) {
      const f = fs.next();
      if (p.base && f.getName().indexOf(p.base + "_rev") === 0 && f.getName() !== p.nome) {
        f.setName(f.getName().replace(/\.pdf$/i, "_OBSOLETO.pdf"));
        f.moveTo(obs);
      }
    }
    const blob = Utilities.newBlob(Utilities.base64Decode(p.dados), p.mime || "application/pdf", p.nome);
    const novo = pasta.createFile(blob);
    return saida({ ok: true, id: novo.getId(), url: novo.getUrl() });
  } catch (err) {
    return saida({ ok: false, erro: String(err) });
  }
}
function doGet() { return saida({ ok: true, servico: "Arquivo Gávea" }); }
function saida(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/**
 * Frances McNally portfolio site (Google Apps Script web app)
 *
 * Files in this project: Code.gs, Index.html
 *
 * Setup
 * 1. Images live in Drive: My Stuff > Claude outputs > Portfolio site images.
 *    The Canva art and two screenshots are already there. Add these three
 *    with these exact names: headshot.jpg, family-english.jpg, family-signin.jpg
 * 2. The folder ID is already filled in below.
 * 3. Paste the Family English website link (and a resume link, if you want
 *    that button) into LINKS below.
 * 4. Deploy > New deployment > Web app.
 *      Execute as: Me
 *      Who has access: Anyone (or Anyone within hcde.org if the district limits it)
 *
 * Any image that is missing shows a labeled placeholder, so the site never breaks.
 */

var CONFIG = {
  IMAGE_FOLDER_ID: '1JACjS6igOxiFZ9GByvwSArDtrtmXSjVB',
  LINKS: {
    familySite: '',
    signIn: 'demos/family-sign-in/',
    proposal: 'Family-English-Proposal.pdf',
    fourFreedoms: 'games/four-freedoms/',
    leeConmigo: 'demos/lee-conmigo/',
    onePromptShop: 'demos/one-prompt-shop/',
    ctrlAltCreate: 'games/ctrl-alt-create/',
    bridgeLab: 'games/ctrl-alt-create/#bridge',
    flightLab: 'games/ctrl-alt-create/#plane',
    resume: 'Frances-McNally-CV.pdf'
  }
};

function doGet() {
  var html = HtmlService.createHtmlOutputFromFile('Index').getContent();
  var images = loadImages_();

  html = html.replace(/\{\{IMG:([^|}]+)\|([^}]*)\}\}/g, function (_, name, alt) {
    var src = images[name];
    return src
      ? '<img src="' + src + '" alt="' + escapeHtml_(alt) + '">'
      : '<span>' + escapeHtml_(alt) + '<br>(add ' + escapeHtml_(name) + ')</span>';
  });

  html = html.replace(/\{\{SRC:([^}]+)\}\}/g, function (_, name) {
    return images[name] || 'data:,';
  });

  html = html.replace(/\{\{LINK:([^}]+)\}\}/g, function (_, key) {
    return CONFIG.LINKS[key] || '';
  });

  return HtmlService.createHtmlOutput(html)
    .setTitle('Frances McNally')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Reads every image in the folder once per page load and returns name -> data URI. */
function loadImages_() {
  var out = {};
  if (!CONFIG.IMAGE_FOLDER_ID || CONFIG.IMAGE_FOLDER_ID.indexOf('PASTE') === 0) return out;
  try {
    var files = DriveApp.getFolderById(CONFIG.IMAGE_FOLDER_ID).getFiles();
    while (files.hasNext()) {
      var f = files.next();
      var type = f.getMimeType();
      if (type.indexOf('image/') !== 0 && type.indexOf('audio/') !== 0) continue;
      out[f.getName()] = 'data:' + type + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes());
    }
  } catch (e) {
    console.warn('Image folder not readable: ' + e);
  }
  return out;
}

function escapeHtml_(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

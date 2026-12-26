// ai.js — AI Özet Sayfası

// ─── DURUM DEĞİŞKENLERİ ───
var uploadedFiles   = [];
var apiKey          = '';
var analysisResults = null;
var recentAnalyses  = [];
var _benimId        = null;   // Supabase user id (Özetlerim için)

// API key banner'ı gizle — demo modda gömülü key kullanılıyor
document.addEventListener('DOMContentLoaded', function() {
  var banner = document.getElementById('api-key-banner');
  if (banner) banner.style.display = 'none';
  window._apiKey = apiKey;
});

// ─── SAYFA SEKMELERİ (Analiz Et / Özetlerim) ───
// buddy-tab tarzı — sekme geçişi
function aiSekmeGec(btn, sekme) {
    document.querySelectorAll('.buddy-tab').forEach(function(b) { b.classList.remove('aktif'); });
    btn.classList.add('aktif');
    document.getElementById('sekme-analiz').style.display    = sekme === 'analiz'    ? '' : 'none';
    document.getElementById('sekme-ozetlerim').style.display = sekme === 'ozetlerim' ? '' : 'none';
}

// ─── API KEY ───
function saveApiKey() {
    var val = document.getElementById('api-key-input').value.trim();
    if (!val.startsWith('sk-ant-')) {
        alert('Geçerli bir Anthropic API anahtarı giriniz (sk-ant- ile başlamalı)');
        return;
    }
    apiKey = val;
    window._apiKey = val;
    document.getElementById('api-key-banner').style.display = 'none';
}

// ─── DRAG & DROP ───
function handleDragOver(e) {
    e.preventDefault();
    document.getElementById('dropZone').classList.add('drag-over');
}

function handleDragLeave(e) {
    document.getElementById('dropZone').classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    document.getElementById('dropZone').classList.remove('drag-over');
    handleFiles(e.dataTransfer.files);
}

// ─── DOSYA YÖNETİMİ ───
function handleFiles(files) {
    var allowedExt = ['.pdf','.txt','.md','.ppt','.pptx','.doc','.docx','.jpg','.jpeg','.png','.gif','.webp'];
    for (var i = 0; i < files.length; i++) {
        var f = files[i];
        if (f.size > 50 * 1024 * 1024) {
            alert(f.name + ' çok büyük (max 50MB)');
            continue;
        }
        var ext = '.' + f.name.split('.').pop().toLowerCase();
        if (!allowedExt.includes(ext)) {
            alert(f.name + ' desteklenmiyor.');
            continue;
        }
        if (!uploadedFiles.find(function (u) { return u.name === f.name; })) {
            uploadedFiles.push(f);
        }
    }
    renderFileList();
}

function renderFileList() {
    var el  = document.getElementById('fileList');
    var btn = document.getElementById('analyzeBtn');
    var dz  = document.getElementById('dropZone');
    if (uploadedFiles.length === 0) {
        el.innerHTML = '';
        btn.style.display = 'none';
        if (dz) {
            dz.style.display = 'flex';
            dz.innerHTML = '<input type="file" id="fileInput" accept=".pdf,.txt,.md,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp" multiple onchange="handleFiles(this.files)">'
                + '<div style="font-size:32px;margin-bottom:10px">📄</div>'
                + '<div style="font-weight:700;font-size:14px;margin-bottom:6px"><span class="tr">Dosya yükle veya sürükle</span><span class="en">Upload or drag & drop file</span></div>'
                + '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">PDF · DOC · DOCX · PPT · PPTX · TXT · JPG · PNG</div>'
                + '<div style="font-size:11px;color:var(--muted);opacity:0.75"><span class="tr">maks. 50 MB</span><span class="en">max. 50 MB</span></div>';
        }
        return;
    }
    btn.style.display = 'block';

    // Dropzone'u dosya kartına dönüştür
    if (dz) {
        var f0 = uploadedFiles[0];
        var ext0 = f0.name.split('.').pop().toLowerCase();
        var isImg = ['jpg','jpeg','png','gif','webp'].includes(ext0);
        var imgHtml = '';
        if (isImg) {
            try { imgHtml = '<img src="' + URL.createObjectURL(f0) + '" style="max-height:100px;max-width:100%;object-fit:contain;border-radius:8px;margin-bottom:8px;">'; } catch(e) {}
        }
        var icon0 = ext0 === 'pdf' ? '📄' : (ext0==='pptx'||ext0==='ppt') ? '📊' : (ext0==='doc'||ext0==='docx') ? '📝' : isImg ? '🖼️' : '📄';
        dz.innerHTML = '<input type="file" id="fileInput" accept=".pdf,.txt,.md,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp" multiple onchange="handleFiles(this.files)" style="display:none">'
            + imgHtml
            + '<div style="font-size:36px">' + icon0 + '</div>'
            + '<div style="font-weight:700;font-size:13px;margin-top:6px;word-break:break-all;text-align:center">' + f0.name + '</div>'
            + '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + formatBytes(f0.size) + '</div>'
            + (uploadedFiles.length > 1 ? '<div style="font-size:11px;color:var(--blue);margin-top:4px">+' + (uploadedFiles.length-1) + ' dosya daha</div>' : '')
            + '<button onclick="removeFile(0)" style="margin-top:8px;background:none;border:1px solid var(--border);border-radius:6px;padding:3px 12px;cursor:pointer;font-size:12px;color:var(--muted)">✕ Kaldır</button>';
    }

    el.innerHTML = '';
}

function removeFile(i) {
    uploadedFiles.splice(i, 1);
    renderFileList();
}

function formatBytes(b) {
    if (b < 1024)           return b + 'B';
    if (b < 1024 * 1024)    return (b / 1024).toFixed(1) + 'KB';
    return (b / 1024 / 1024).toFixed(1) + 'MB';
}

// ─── DOSYA OKUMA ───
function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
        var isPdf  = file.type === 'application/pdf' || file.name.endsWith('.pdf');
        var isPptx = file.name.endsWith('.pptx') || file.name.endsWith('.ppt');

        if (isPdf) {
            var reader = new FileReader();
            reader.onload = function (e) {
                resolve({ type: 'pdf', name: file.name, data: e.target.result.split(',')[1] });
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);

        } else if (isPptx) {
            var reader = new FileReader();
            reader.onload = function (e) {
                JSZip.loadAsync(e.target.result).then(function (zip) {
                    var slideFiles = [];
                    zip.forEach(function (path, zipEntry) {
                        if (path.match(/^ppt\/slides\/slide\d+\.xml$/)) {
                            slideFiles.push({ path: path, entry: zipEntry });
                        }
                    });
                    slideFiles.sort(function (a, b) {
                        var na = parseInt(a.path.match(/\d+/)[0]);
                        var nb = parseInt(b.path.match(/\d+/)[0]);
                        return na - nb;
                    });
                    var textPromises = slideFiles.map(function (sf, idx) {
                        return sf.entry.async('text').then(function (xmlStr) {
                            var texts   = [];
                            var matches = xmlStr.match(/<a:t[^>]*>([^<]+)<\/a:t>/g) || [];
                            matches.forEach(function (m) {
                                var t = m.replace(/<[^>]+>/g, '').trim();
                                if (t) texts.push(t);
                            });
                            return 'Slayt ' + (idx + 1) + ':\n' + texts.join(' ');
                        });
                    });
                    return Promise.all(textPromises);
                }).then(function (slideTexts) {
                    var fullText = slideTexts.join('\n\n');
                    if (fullText.length > 8000) {
                        fullText = fullText.substring(0, 8000) + '\n[...metin kısaltıldı...]';
                    }
                    resolve({ type: 'text', name: file.name, data: '[PPTX SUNUM: ' + file.name + ']\n\n' + fullText });
                }).catch(reject);
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);

        } else {
            var reader = new FileReader();
            reader.onload = function (e) {
                resolve({ type: 'text', name: file.name, data: e.target.result });
            };
            reader.onerror = reject;
            reader.readAsText(file, 'UTF-8');
        }
    });
}

// ─── ANALİZ ───
async function analyzeFiles() {
  if (!window._statusKontrol('upload')) return;
    if (!apiKey) {
        alert('Lütfen önce Claude API anahtarınızı girin.');
        document.getElementById('api-key-input').focus();
        return;
    }
    if (uploadedFiles.length === 0) {
        alert('Lütfen en az bir dosya yükleyin.');
        return;
    }

    var resultCard = document.getElementById('resultCard');
    resultCard.style.display = 'block';
    document.getElementById('tab-summary').innerHTML = '<div class="ai-loading"><div class="spinner"></div><div style="font-size:13px;color:var(--muted);">Claude analiz ediyor...</div></div>';
    document.getElementById('tab-mcq').innerHTML   = '';
    document.getElementById('tab-terms').innerHTML = '<div class="ai-loading"><div class="spinner"></div></div>';
    document.getElementById('tab-openq').innerHTML = '<div class="ai-loading"><div class="spinner"></div></div>';
    document.getElementById('resultFileName').textContent = '— ' + uploadedFiles.map(function (f) { return f.name; }).join(', ');
    document.getElementById('scoreVal').textContent = '...';
    document.getElementById('scoreBar').style.width = '0%';

    try {
        var fileContents = await Promise.all(uploadedFiles.map(readFileAsText));
        var msgContent   = [];
        var textParts    = [];

        for (var fc of fileContents) {
            if (fc.type === 'pdf') {
                msgContent.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: fc.data }, title: fc.name });
            } else {
                textParts.push('=== DOSYA: ' + fc.name + ' ===\n' + fc.data);
            }
        }

        var hedefDil = (typeof lang !== 'undefined' && lang === 'en') ? 'İngilizce' : 'Türkçe';

        var prompt = `Sen AtılımNest akademik platformunun AI asistanısın. Aşağıdaki ders notunu/dökümanı analiz et.

ÇIKTI FORMATINI TAM OLARAK AŞAĞIDAKİ JSON YAPISI OLARAK VER. Başka hiçbir şey yazma.

{
  "summary": "3-4 cümlelik ${hedefDil} özet. Notun ana konusunu ve temel kavramlarını kısaca belirt.",
  "multipleChoice": [
    {
      "question": "Soru metni? (${hedefDil})",
      "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
      "answer": "A",
      "explanation": "Neden doğru kısa açıklama (${hedefDil})"
    }
  ],
  "openEnded": [
    "Açık uçlu soru 1? (${hedefDil})",
    "Açık uçlu soru 2? (${hedefDil})",
    "Açık uçlu soru 3? (${hedefDil})",
    "Açık uçlu soru 4? (${hedefDil})",
    "Açık uçlu soru 5? (${hedefDil})"
  ],
  "keyTerms": ["terim1", "terim2", "terim3", "terim4", "terim5", "terim6"],
  "studyPlan": {
    "overview": "Bu konuyu çalışmak için genel strateji ve yaklaşım (2-3 cümle), (${hedefDil}).",
    "estimatedTime": "Tahmini çalışma süresi (örn: 3-4 saat)",
    "difficulty": "Kolay/Orta/Zor",
    "prerequisites": ["Önkoşul 1", "Önkoşul 2"],
    "steps": [
      { "step": 1, "title": "Başlık", "action": "Ne yapılmalı", "duration": "~30 dk" },
      { "step": 2, "title": "Başlık", "action": "Ne yapılmalı", "duration": "~45 dk" },
      { "step": 3, "title": "Başlık", "action": "Ne yapılmalı", "duration": "~30 dk" }
    ],
    "resources": ["Kaynak 1", "Kaynak 2"],
    "tips": ["İpucu 1", "İpucu 2"]
  },
  "qualityScore": {
    "overall": 0,
    "clarity": 0,
    "completeness": 0,
    "structure": 0,
    "feedback": ""
  }
}

Kurallar:
- multipleChoice: tam 10 soru
- openEnded: tam 5 soru
- keyTerms: 6-8 terim
- studyPlan.steps: 3-5 adım
- Tüm içerik (${hedefDil}) dilinde olmalı.
- qualityScore değerlendirme kriterleri (0-100 tam sayı, dürüst ve gerçekçi değerlendir):
  * overall: Genel akademik kalite. Dağınık/eksik notlar → 35-55, yüzeysel notlar → 55-68, ortalama notlar → 68-78, iyi notlar → 78-87, mükemmel notlar → 87-97. Şablondan bağımsız, gerçekten değerlendir.
  * clarity: Dilin anlaşılırlığı — cümleler açık mı, terminoloji tutarlı mı, akış var mı?
  * completeness: Konunun eksiksizliği — eksik bölüm/başlık var mı, yüzeysel mi?
  * structure: Organizasyon — başlık/alt başlık düzeni, mantıksal sıra, görsel düzen
  * feedback: Notun spesifik güçlü ve zayıf yönleri hakkında somut 2-3 cümle. "Notunuz iyi hazırlanmış" gibi klişe yazma, gerçek gözlem yaz. (${hedefDil})
- Sadece JSON, başka hiçbir şey yazma`;

        if (textParts.length > 0) {
            msgContent.push({ type: 'text', text: textParts.join('\n\n') + '\n\n' + prompt });
        } else {
            msgContent.push({ type: 'text', text: prompt });
        }

        var response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
                model: 'claude-sonnet-4-5-20250929',
                max_tokens: 4000,
                messages: [{ role: 'user', content: msgContent }]
            })
        });

        if (!response.ok) {
            var err = await response.json();
            throw new Error(err.error?.message || 'API hatası: ' + response.status);
        }

        var data    = await response.json();
        var raw     = data.content[0].text;
        var cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
        var jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error('Claude geçerli JSON döndürmedi. Ham yanıt: ' + raw.substring(0, 300));

        var jsonStr      = jsonMatch[0];
        var openBraces   = (jsonStr.match(/\{/g) || []).length;
        var closeBraces  = (jsonStr.match(/\}/g) || []).length;
        var openBrackets = (jsonStr.match(/\[/g) || []).length;
        var closeBrackets = (jsonStr.match(/\]/g) || []).length;
        while (closeBrackets < openBrackets) { jsonStr += ']'; closeBrackets++; }
        while (closeBraces  < openBraces)   { jsonStr += '}'; closeBraces++; }

        var result;
        try {
            result = JSON.parse(jsonStr);
        } catch (parseErr) {
            var summaryMatch = cleaned.match(/"summary"\s*:\s*"([^"]{10,})"/);
            if (summaryMatch) {
                result = {
                    summary: summaryMatch[1],
                    multipleChoice: [],
                    openEnded: [],
                    keyTerms: [],
                    studyPlan: null,
                    qualityScore: { overall: 0, clarity: 0, completeness: 0, structure: 0, feedback: 'JSON parse hatası oluştu.' }
                };
            } else {
                throw new Error('JSON parse hatası: ' + parseErr.message + ' | Ham yanıt başı: ' + raw.substring(0, 200));
            }
        }

        analysisResults = result;
        renderSummary(result);
        renderMCQ(result.multipleChoice);
        renderTerms(result.keyTerms);
        renderOpenQ(result.openEnded);
        renderStudyPlan(result.studyPlan);
        renderQuality(result.qualityScore);
        if (typeof setLang === 'function') setLang(typeof lang !== 'undefined' ? lang : 'tr');

        recentAnalyses.unshift({
            name:  uploadedFiles[0].name,
            time:  new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
            score: result.qualityScore.overall
        });
        if (recentAnalyses.length > 5) recentAnalyses.pop();
        renderRecent();

        // Supabase'e kaydet (kullanıcı giriş yapmışsa)
        await _cacheKaydet(result, uploadedFiles[0].name);
        // Özetlerim listesini güncelle
        await _ozetlerimYukle();

    } catch (e) {
        document.getElementById('tab-summary').innerHTML =
            '<div style="color:var(--red);padding:12px;background:#FDE8E8;border-radius:8px;font-size:13px;">❌ Hata: ' + e.message + '</div>';
        document.getElementById('scoreVal').textContent = '—';
    }
}

// ─── RENDER FONKSİYONLARI ───
function renderSummary(r) {
    document.getElementById('tab-summary').innerHTML =
        '<div style="font-size:14px;line-height:1.8;">' + escapeHtml(r.summary) + '</div>';
}

function renderMCQ(questions) {
    var html = (questions || []).map(function (q, qi) {
        return '<div class="mcq-card">'
            + '<div class="mcq-q">' + (qi + 1) + '. ' + escapeHtml(q.question) + '</div>'
            + '<div class="mcq-options">'
            + q.options.map(function (opt, oi) {
                var letter = String.fromCharCode(65 + oi);
                return '<div class="mcq-opt" onclick="checkAnswer(this,\'' + letter + '\',\'' + q.answer + '\',\'' + qi + '\')" data-qi="' + qi + '" data-letter="' + letter + '">' + escapeHtml(opt) + '</div>';
            }).join('')
            + '</div>'
            + '<div id="mcq-exp-' + qi + '" style="display:none;margin-top:8px;font-size:12px;color:var(--green);background:var(--green-bg);padding:8px 12px;border-radius:7px;">✓ ' + escapeHtml(q.explanation || '') + '</div>'
            + '</div>';
    }).join('');
    document.getElementById('tab-mcq').innerHTML = html;
}

function checkAnswer(el, letter, correct, qi) {
    var opts = el.parentElement.querySelectorAll('.mcq-opt');
    opts.forEach(function (o) { o.style.pointerEvents = 'none'; });
    if (letter === correct) {
        el.classList.add('selected-correct');
    } else {
        el.classList.add('selected-wrong');
        opts.forEach(function (o) {
            if (o.getAttribute('data-letter') === correct) o.classList.add('reveal-correct');
        });
    }
    var expEl = document.getElementById('mcq-exp-' + qi);
    if (expEl) expEl.style.display = 'block';
}

function renderTerms(terms) {
    document.getElementById('tab-terms').innerHTML =
        '<div class="key-term-grid">'
        + (terms || []).map(function (t) { return '<span class="key-term-chip">' + escapeHtml(t) + '</span>'; }).join('')
        + '</div>';
}

function renderOpenQ(questions) {
    var curLang = (typeof lang !== 'undefined' && lang === 'en') ? 'en' : 'tr';
    document.getElementById('tab-openq').innerHTML = (questions || []).map(function (q, i) {
        var btnLabel = curLang === 'en' ? 'Get Answer' : 'Cevabı Al';
        return '<div style="padding:12px;border-left:3px solid var(--mid);margin-bottom:10px;background:rgba(74,144,217,.05);border-radius:0 8px 8px 0;">'
            + '<strong style="font-size:12px;color:var(--mid);">' + (curLang === 'en' ? 'QUESTION' : 'SORU') + ' ' + (i + 1) + '</strong><br>'
            + '<span style="font-size:13.5px;">' + escapeHtml(q) + '</span>'
            + '<div style="margin-top:8px;">'
            + '<button class="btn-outline" style="font-size:12px;padding:5px 14px;" onclick="openAnswerModal(' + i + ')">'
            + '💡 ' + btnLabel
            + '</button>'
            + '</div>'
            + '</div>';
    }).join('');
}

// ─── CEVAP MODAL ───
var _answerModalQ = '';

function openAnswerModal(qi) {
    if (!analysisResults || !analysisResults.openEnded) return;
    _answerModalQ = analysisResults.openEnded[qi];

    // Modal yoksa oluştur
    if (!document.getElementById('answer-modal')) {
        var m = document.createElement('div');
        m.id = 'answer-modal';
        m.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9999;align-items:center;justify-content:center;';
        m.innerHTML = '<div style="background:var(--card);border-radius:14px;padding:24px;max-width:520px;width:90%;max-height:80vh;overflow-y:auto;box-shadow:0 8px 40px rgba(0,0,0,0.18);">'
            + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">'
            + '<div style="font-weight:700;font-size:15px;">💡 <span id="am-title">Cevap</span></div>'
            + '<button onclick="closeAnswerModal()" style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--text);">✕</button>'
            + '</div>'
            + '<div id="am-question" style="font-size:13.5px;padding:10px 12px;background:var(--gray);border-radius:8px;margin-bottom:14px;border-left:3px solid var(--mid);"></div>'
            + '<div id="am-answer" style="font-size:13.5px;line-height:1.8;min-height:60px;"></div>'
            + '<button class="btn-primary" style="width:100%;margin-top:16px;padding:10px;" onclick="fetchAnswer()">'
            + '🤖 <span id="am-btn-text">Claude\'dan Cevap Al</span>'
            + '</button>'
            + '</div>';
        document.body.appendChild(m);
    }

    var curLang = (typeof lang !== 'undefined' && lang === 'en') ? 'en' : 'tr';
    document.getElementById('am-title').textContent   = curLang === 'en' ? 'Answer' : 'Cevap';
    document.getElementById('am-btn-text').textContent = curLang === 'en' ? 'Get Answer from Claude' : "Claude'dan Cevap Al";
    document.getElementById('am-question').textContent = _answerModalQ;
    document.getElementById('am-answer').innerHTML     = '';

    var modal = document.getElementById('answer-modal');
    modal.style.display = 'flex';
}

function closeAnswerModal() {
    var m = document.getElementById('answer-modal');
    if (m) m.style.display = 'none';
}

async function fetchAnswer() {
    if (!apiKey) { alert('Lütfen önce API anahtarınızı girin.'); return; }
    var ansEl   = document.getElementById('am-answer');
    var btnText = document.getElementById('am-btn-text');
    var curLang = (typeof lang !== 'undefined' && lang === 'en') ? 'en' : 'tr';

    ansEl.innerHTML = '<div class="ai-loading"><div class="spinner"></div></div>';
    btnText.textContent = curLang === 'en' ? 'Loading...' : 'Yükleniyor...';

    // Dosya içeriğini de bağlam olarak gönder
    var context = '';
    if (analysisResults && analysisResults.summary) {
        context = (curLang === 'en' ? 'Context (note summary): ' : 'Bağlam (not özeti): ') + analysisResults.summary;
    }

    var hedefDil = curLang === 'en' ? 'English' : 'Türkçe';
    var promptText = context + '\n\n'
        + (curLang === 'en' ? 'Question: ' : 'Soru: ') + _answerModalQ + '\n\n'
        + (curLang === 'en'
            ? 'Answer this question PRIMARILY using the uploaded document. Quote or reference the specific section of the document your answer comes from (e.g. "According to the document..."). You may briefly add external context only if the document does not fully cover the topic, and clearly label it as additional information.'
            : 'Bu soruyu ÖNCE yüklenen belgeden yanıtla. Cevabın hangi bölümden geldiğini belirt (örn. "Belgede belirtildiği üzere..."). Belge konuyu tam kapsamıyorsa kısa ek bilgi ekleyebilirsin, ancak bunu açıkça "Ek bilgi:" diye işaretle.') + '\n\n';

    try {
        var response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
                model: 'claude-sonnet-4-5-20250929',
                max_tokens: 1000,
                messages: [{ role: 'user', content: promptText }]
            })
        });
        if (!response.ok) {
            var err = await response.json();
            throw new Error(err.error?.message || 'API hatası: ' + response.status);
        }
        var data   = await response.json();
        var answer = data.content[0].text;
        ansEl.innerHTML = '<div style="font-size:13.5px;line-height:1.8;white-space:pre-wrap;">' + escapeHtml(answer) + '</div>';
        btnText.textContent = curLang === 'en' ? 'Get New Answer' : 'Yeni Cevap Al';
    } catch (e) {
        ansEl.innerHTML = '<div style="color:var(--red);font-size:13px;">❌ ' + escapeHtml(e.message) + '</div>';
        btnText.textContent = curLang === 'en' ? 'Try Again' : 'Tekrar Dene';
    }
}

function renderStudyPlan(sp) {
    if (!sp) {
        document.getElementById('tab-study').innerHTML = '<div style="color:var(--muted);font-size:13px;">Çalışma planı oluşturulamadı.</div>';
        return;
    }
    var diffColor = sp.difficulty === 'Kolay' ? 'var(--green)' : sp.difficulty === 'Zor' ? 'var(--red)' : 'var(--orange)';
    var diffBg    = sp.difficulty === 'Kolay' ? 'var(--green-bg)' : sp.difficulty === 'Zor' ? '#FDE8E8' : 'var(--orange-bg)';
    var stepsHtml = (sp.steps || []).map(function (s) {
        return '<div style="display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--border);">'
            + '<div style="background:var(--blue-light);color:var(--blue);width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;">' + s.step + '</div>'
            + '<div style="flex:1;">'
            + '<div style="font-weight:700;font-size:13.5px;margin-bottom:2px;">' + escapeHtml(s.title) + '</div>'
            + '<div style="font-size:13px;color:var(--text);">' + escapeHtml(s.action) + '</div>'
            + '</div>'
            + '<div style="font-size:11.5px;color:var(--muted);white-space:nowrap;">' + escapeHtml(s.duration) + '</div>'
            + '</div>';
    }).join('');
    var prereqHtml = (sp.prerequisites || []).map(function (p) {
        return '<span style="background:var(--gray);padding:3px 10px;border-radius:12px;font-size:12px;margin-right:6px;margin-bottom:6px;display:inline-block;">' + escapeHtml(p) + '</span>';
    }).join('');
    var tipsHtml = (sp.tips || []).map(function (t) {
        return '<div style="display:flex;gap:8px;margin-bottom:6px;"><span style="color:var(--blue);">💡</span><span style="font-size:13px;">' + escapeHtml(t) + '</span></div>';
    }).join('');
    var resHtml = (sp.resources || []).map(function (r) {
        return '<div style="font-size:13px;padding:4px 0;border-bottom:1px solid var(--border);">📚 ' + escapeHtml(r) + '</div>';
    }).join('');

    document.getElementById('tab-study').innerHTML =
        '<div style="margin-bottom:14px;">'
        + '<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">'
        + '<span style="background:' + diffBg + ';color:' + diffColor + ';padding:3px 12px;border-radius:12px;font-size:12px;font-weight:700;">' + escapeHtml(sp.difficulty || '') + '</span>'
        + '<span style="font-size:13px;color:var(--muted);">⏱ ' + escapeHtml(sp.estimatedTime || '') + '</span>'
        + '</div>'
        + '<div style="font-size:13.5px;line-height:1.75;background:var(--gray);padding:12px;border-radius:10px;margin-bottom:14px;">' + escapeHtml(sp.overview || '') + '</div>'
        + '</div>'
        + (prereqHtml ? '<div style="margin-bottom:14px;"><div style="font-weight:700;font-size:13px;margin-bottom:8px;">📋 Önkoşullar</div>' + prereqHtml + '</div>' : '')
        + '<div style="margin-bottom:14px;"><div style="font-weight:700;font-size:13px;margin-bottom:4px;">🗂 Çalışma Adımları</div>' + stepsHtml + '</div>'
        + (tipsHtml ? '<div style="margin-bottom:14px;"><div style="font-weight:700;font-size:13px;margin-bottom:8px;">💡 İpuçları</div>' + tipsHtml + '</div>' : '')
        + (resHtml  ? '<div><div style="font-weight:700;font-size:13px;margin-bottom:8px;">📚 Kaynaklar</div>' + resHtml + '</div>' : '');
}

function renderQuality(q) {
    document.getElementById('scoreVal').textContent      = q.overall;
    document.getElementById('scoreBar').style.width      = q.overall + '%';
    document.getElementById('clarityVal').textContent    = q.clarity;
    document.getElementById('completeVal').textContent   = q.completeness;
    document.getElementById('structureVal').textContent  = q.structure;
    document.getElementById('scoreFeedback').textContent = q.feedback;
}

function renderRecent() {
    var el = document.getElementById('recentList');
    if (!el) return;
    el.innerHTML = recentAnalyses.map(function (r) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">'
            + '<div>'
            + '<div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px;">' + escapeHtml(r.name) + '</div>'
            + '<div style="font-size:11px;color:var(--muted);">' + r.time + '</div>'
            + '</div>'
            + '<div style="background:var(--blue-light);color:var(--blue);padding:2px 10px;border-radius:12px;font-size:12px;font-weight:700;">' + r.score + '</div>'
            + '</div>';
    }).join('');
}

// ─── TAB & YARDIMCI ───
function switchTab(tab, btn) {
    ['summary', 'mcq', 'terms', 'openq', 'study'].forEach(function (t) {
        var el = document.getElementById('tab-' + t);
        if (el) el.style.display = t === tab ? 'block' : 'none';
    });
    document.querySelectorAll('.ai-tab-row .ai-tab').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
}

function reanalyze() { analyzeFiles(); }

function copyResult() {
    if (!analysisResults) return;
    var text = 'ÖZET:\n' + analysisResults.summary
        + '\n\nANAHTAR TERİMLER:\n' + analysisResults.keyTerms.join(', ')
        + '\n\nAÇIK UÇLU SORULAR:\n' + analysisResults.openEnded.map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n');
    navigator.clipboard.writeText(text).then(function () { alert('Sonuçlar panoya kopyalandı!'); });
}

// ─── SUPABASE — ANALİZİ KAYDET ───
// Analiz tamamlanınca note_ai_cache tablosuna kaydeder.
// note_id null bırakılır (kullanıcının kendi dosyası).
async function _cacheKaydet(result, fileName) {
    if (!window.sb) return;
    try {
        var res = await window.sb.auth.getUser();
        if (!res.data || !res.data.user) return;
        _benimId = res.data.user.id;

        await window.sb.from('note_ai_cache').insert({
            note_id:         null,
            user_id:         _benimId,
            file_name:       fileName,
            summary:         result.summary || '',
            multiple_choice: result.multipleChoice || [],
            open_ended:      result.openEnded || [],
            key_terms:       result.keyTerms || [],
            quality_score:   result.qualityScore || {},
            truncated:       false
        });
    } catch(e) {}
}

// ─── SUPABASE — ÖZETLERİM LİSTESİ YÜKLEMELERİ ───
// Kullanıcının kaydettiği analizleri çeker ve Özetlerim tab'ını doldurur.
async function _ozetlerimYukle() {
    if (!window.sb) return;
    try {
        var res = await window.sb.auth.getUser();
        if (!res.data || !res.data.user) return;
        _benimId = res.data.user.id;

        var { data, error } = await window.sb
            .from('note_ai_cache')
            .select('id, file_name, summary, quality_score, created_at, multiple_choice, open_ended, key_terms')
            .eq('user_id', _benimId)
            .order('created_at', { ascending: false })
            .limit(50);

        if (error || !data) return;
        _renderOzetlerimTab(data);
    } catch(e) {}
}

// ─── RENDER — ÖZETLERİM TAB ───
function _renderOzetlerimTab(analizler) {
    var el = document.getElementById('tab-ozetlerim');
    if (!el) return;

    // Tab badge sayısını güncelle
    var sayi = document.getElementById('ozet-sayi');
    if (sayi) {
        if (analizler && analizler.length > 0) {
            sayi.textContent = analizler.length > 9 ? '9+' : analizler.length;
            sayi.style.display = 'inline-flex';
        } else {
            sayi.style.display = 'none';
        }
    }

    if (!analizler || analizler.length === 0) {
        el.innerHTML =
            '<div style="text-align:center;padding:32px 16px;color:var(--muted);">' +
            '  <div style="font-size:36px;margin-bottom:10px">📂</div>' +
            '  <div style="font-size:13px"><span class="tr">Henüz kaydedilmiş analiz yok.</span><span class="en">No saved analyses yet.</span></div>' +
            '</div>';
        return;
    }

    el.innerHTML = analizler.map(function(a) {
        var skor   = (a.quality_score && a.quality_score.overall) ? a.quality_score.overall : '—';
        var tarih  = a.created_at ? new Date(a.created_at).toLocaleDateString('tr-TR', { day:'2-digit', month:'2-digit', year:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';
        var ozet   = (a.summary || '').substring(0, 120) + (a.summary && a.summary.length > 120 ? '…' : '');
        var renk   = skor >= 80 ? 'var(--green)' : skor >= 60 ? 'var(--orange)' : 'var(--red)';
        var renBg  = skor >= 80 ? 'var(--green-bg)' : skor >= 60 ? 'var(--orange-bg)' : '#FDE8E8';

        return '<div class="ozet-kart" onclick="_ozetDetayAc(\'' + a.id + '\')" data-ozet-id="' + a.id + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;">' +
              '<div style="font-weight:700;font-size:13.5px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
                '📄 ' + escapeHtml(a.file_name || 'Dosyasız analiz') +
              '</div>' +
              '<div style="background:' + renBg + ';color:' + renk + ';padding:3px 10px;border-radius:12px;font-size:12px;font-weight:700;flex-shrink:0;">' +
                skor +
              '</div>' +
            '</div>' +
            '<div style="font-size:12px;color:var(--muted);margin-bottom:8px;">' + tarih + '</div>' +
            '<div style="font-size:12.5px;color:var(--text);line-height:1.6;">' + escapeHtml(ozet) + '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">' +
              '<button class="btn-outline" style="font-size:11.5px;padding:5px 12px;" onclick="event.stopPropagation();_ozetDetayAc(\'' + a.id + '\')">' +
                '🔍 <span class="tr">Detayları Gör</span><span class="en">View Details</span>' +
              '</button>' +
              '<button style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:18px;padding:0 4px;" title="Sil" onclick="event.stopPropagation();_ozetSil(\'' + a.id + '\')">' +
                '🗑' +
              '</button>' +
            '</div>' +
        '</div>';
    }).join('');
}

// ─── ÖZET DETAY MODAL ───
// Seçilen analizi tam detayıyla modal'da gösterir.
// _ozetlerimData cache'ine kaydedilen analizleri tutar.
var _ozetlerimData = {};

async function _ozetDetayAc(id) {
    // Önce cache'e bak
    var analiz = _ozetlerimData[id];
    if (!analiz && window.sb) {
        try {
            var { data } = await window.sb
                .from('note_ai_cache')
                .select('*')
                .eq('id', id)
                .single();
            if (data) { analiz = data; _ozetlerimData[id] = data; }
        } catch(e) {}
    }
    if (!analiz) return;

    // Modal yoksa oluştur
    if (!document.getElementById('ozet-detay-modal')) {
        var m = document.createElement('div');
        m.id = 'ozet-detay-modal';
        m.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:9999;align-items:center;justify-content:center;padding:12px;';
        m.innerHTML =
            '<div style="background:var(--card);border-radius:16px;width:100%;max-width:680px;max-height:88vh;overflow-y:auto;box-shadow:0 8px 48px rgba(0,0,0,0.22);">' +
              '<div style="padding:20px 20px 0;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;background:var(--card);z-index:1;border-bottom:1px solid var(--border);padding-bottom:14px;">' +
                '<div id="odm-baslik" style="font-weight:700;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:80%;"></div>' +
                '<button onclick="_ozetDetayKapat()" style="background:none;border:none;font-size:22px;cursor:pointer;color:var(--muted);flex-shrink:0;">✕</button>' +
              '</div>' +
              '<div style="padding:16px 20px;">' +
                '<div id="odm-meta" style="font-size:12px;color:var(--muted);margin-bottom:14px;display:flex;gap:12px;flex-wrap:wrap;"></div>' +
                '<!-- Tab Row -->' +
                '<div class="ai-tab-row">' +
                  '<button class="ai-tab active" onclick="_odmTab(\'ozet\',this)">📝 <span class="tr">Özet</span><span class="en">Summary</span></button>' +
                  '<button class="ai-tab" onclick="_odmTab(\'mcq\',this)">❓ <span class="tr">Sorular</span><span class="en">Questions</span></button>' +
                  '<button class="ai-tab" onclick="_odmTab(\'terimler\',this)">🔑 <span class="tr">Terimler</span><span class="en">Terms</span></button>' +
                  '<button class="ai-tab" onclick="_odmTab(\'acik\',this)">💡 <span class="tr">Açık Uçlu</span><span class="en">Open-Ended</span></button>' +
                '</div>' +
                '<div id="odm-ozet" class="ai-result-box"></div>' +
                '<div id="odm-mcq" style="display:none"></div>' +
                '<div id="odm-terimler" class="ai-result-box" style="display:none"></div>' +
                '<div id="odm-acik" class="ai-result-box" style="display:none"></div>' +
              '</div>' +
            '</div>';
        document.body.appendChild(m);
    }

    // İçeriği doldur
    var tarih = analiz.created_at
        ? new Date(analiz.created_at).toLocaleDateString('tr-TR', { day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' })
        : '';
    var skor  = (analiz.quality_score && analiz.quality_score.overall) ? analiz.quality_score.overall : '—';

    document.getElementById('odm-baslik').textContent = '📄 ' + (analiz.file_name || 'Analiz');
    document.getElementById('odm-meta').innerHTML =
        '<span>🕐 ' + tarih + '</span>' +
        '<span style="background:var(--blue-light);color:var(--blue);padding:2px 8px;border-radius:10px;font-weight:700;">Skor: ' + skor + '</span>';

    // Özet
    document.getElementById('odm-ozet').innerHTML =
        '<div style="font-size:14px;line-height:1.8;">' + escapeHtml(analiz.summary || '') + '</div>';

    // MCQ
    var mcqData = Array.isArray(analiz.multiple_choice) ? analiz.multiple_choice : [];
    if (typeof analiz.multiple_choice === 'string') {
        try { mcqData = JSON.parse(analiz.multiple_choice); } catch(e) { mcqData = []; }
    }
    var mcqHtml = mcqData.map(function(q, qi) {
        return '<div class="mcq-card">' +
            '<div class="mcq-q">' + (qi + 1) + '. ' + escapeHtml(q.question || '') + '</div>' +
            '<div class="mcq-options">' +
            (q.options || []).map(function(opt, oi) {
                var letter = String.fromCharCode(65 + oi);
                return '<div class="mcq-opt" onclick="checkAnswer(this,\'' + letter + '\',\'' + q.answer + '\',\'odm' + qi + '\')" data-qi="odm' + qi + '" data-letter="' + letter + '">' + escapeHtml(opt) + '</div>';
            }).join('') +
            '</div>' +
            '<div id="mcq-exp-odm' + qi + '" style="display:none;margin-top:8px;font-size:12px;color:var(--green);background:var(--green-bg);padding:8px 12px;border-radius:7px;">✓ ' + escapeHtml(q.explanation || '') + '</div>' +
        '</div>';
    }).join('');
    document.getElementById('odm-mcq').innerHTML = mcqHtml || '<div style="color:var(--muted);font-size:13px;padding:12px;">Soru bulunamadı.</div>';

    // Terimler
    var terms = Array.isArray(analiz.key_terms) ? analiz.key_terms : [];
    if (typeof analiz.key_terms === 'string') { try { terms = JSON.parse(analiz.key_terms); } catch(e) { terms = []; } }
    document.getElementById('odm-terimler').innerHTML =
        '<div class="key-term-grid">' +
        terms.map(function(t) { return '<span class="key-term-chip">' + escapeHtml(t) + '</span>'; }).join('') +
        '</div>';

    // Açık uçlu sorular
    var openq = Array.isArray(analiz.open_ended) ? analiz.open_ended : [];
    if (typeof analiz.open_ended === 'string') { try { openq = JSON.parse(analiz.open_ended); } catch(e) { openq = []; } }
    document.getElementById('odm-acik').innerHTML = openq.map(function(q, i) {
        return '<div style="padding:12px;border-left:3px solid var(--mid);margin-bottom:10px;background:rgba(74,144,217,.05);border-radius:0 8px 8px 0;">' +
            '<strong style="font-size:12px;color:var(--mid);">SORU ' + (i + 1) + '</strong><br>' +
            '<span style="font-size:13.5px;">' + escapeHtml(q) + '</span>' +
        '</div>';
    }).join('') || '<div style="color:var(--muted);font-size:13px;padding:12px;">Açık uçlu soru bulunamadı.</div>';

    // İlk tab'ı aktif yap
    document.querySelectorAll('#ozet-detay-modal .ai-tab').forEach(function(b) { b.classList.remove('active'); });
    document.querySelector('#ozet-detay-modal .ai-tab').classList.add('active');
    ['ozet','mcq','terimler','acik'].forEach(function(t) {
        var el = document.getElementById('odm-' + t);
        if (el) el.style.display = t === 'ozet' ? 'block' : 'none';
    });

    var modal = document.getElementById('ozet-detay-modal');
    modal.style.display = 'flex';
}

function _ozetDetayKapat() {
    var m = document.getElementById('ozet-detay-modal');
    if (m) m.style.display = 'none';
}

// Detay modal tab geçişi
function _odmTab(tab, btn) {
    ['ozet','mcq','terimler','acik'].forEach(function(t) {
        var el = document.getElementById('odm-' + t);
        if (el) el.style.display = t === tab ? 'block' : 'none';
    });
    document.querySelectorAll('#ozet-detay-modal .ai-tab').forEach(function(b) { b.classList.remove('active'); });
    if (btn) btn.classList.add('active');
}

// ─── ÖZET SİL ───
async function _ozetSil(id) {
    var onay = confirm((typeof lang !== 'undefined' && lang === 'en')
        ? 'Delete this analysis?' : 'Bu analizi silmek istiyor musun?');
    if (!onay) return;
    if (!window.sb) return;
    try {
        await window.sb.from('note_ai_cache').delete().eq('id', id);
        delete _ozetlerimData[id];
        var kart = document.querySelector('[data-ozet-id="' + id + '"]');
        if (kart) {
            kart.style.opacity = '0';
            kart.style.transition = 'opacity 0.25s';
            setTimeout(function() { kart.remove(); }, 250);
        }
    } catch(e) {}
}

function escapeHtml(s) {
    return String(s)
        .replace(/&/g,  '&amp;')
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;');
}

// ─── DİL DEĞİŞİNCE YENİDEN RENDER ───
// Dil değişince hook — langChanged event ile tetiklenir
function onAiLangChange() {
    if (!analysisResults) return;
    // Sadece UI etiketlerini çevir (özet/sorular AI çıktısı olduğu için değişmez)
    renderOpenQ(analysisResults.openEnded);
    renderRecent();
    // Modal açıksa başlığını güncelle
    var modal = document.getElementById('answer-modal');
    if (modal && modal.style.display === 'flex') {
        var curLang = (typeof lang !== 'undefined' && lang === 'en') ? 'en' : 'tr';
        document.getElementById('am-title').textContent    = curLang === 'en' ? 'Answer' : 'Cevap';
        document.getElementById('am-btn-text').textContent = curLang === 'en' ? 'Get Answer from Claude' : "Claude'dan Cevap Al";
    }
}

// Dil değişince AI UI'ını güncelle
document.addEventListener('langChanged', function() {
    onAiLangChange();
});

// Supabase hazır olunca badge'i doldur
(function() {
    var _aiRetry = 0;
    function _aiOzetBadgeBaslat() {
      if (window.sb) {
        window.sb.auth.getUser().then(function(res) {
          if (!res.data.user) return;
          window.sb.from('note_ai_cache')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', res.data.user.id)
            .then(function(r) {
              var el = document.getElementById('ozet-sayi');
              if (el) {
                el.textContent = r.count || 0;
                el.style.display = r.count > 0 ? 'inline-flex' : 'none';
              }
            });
        });
      } else if (_aiRetry++ < 30) {
        setTimeout(_aiOzetBadgeBaslat, 100);
      }
    }
    _aiOzetBadgeBaslat();
})();



// ─── KULLANICI REHBERİ (ONBOARDING) ─────────────────────────────────────────

function baslatAiTuru() {
  const turTamamlandi = localStorage.getItem('aiTuruTamamlandi');
  if (turTamamlandi === 'evet' || !window.driver) return;

  // Elementin sayfada var olup olmadığını kontrol et
  function elementVarMi(sel) {
    try { return !!document.querySelector(sel); } catch(e) { return false; }
  }

  const driverObj = window.driver.js.driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    doneBtnText: t('Bitir', 'Done'),
    closeBtnText: t('Kapat', 'Close'),
    nextBtnText: t('İleri', 'Next') + ' ➔',
    prevBtnText: '⬅ ' + t('Geri', 'Back'),
    onDestroyStarted: () => {
      localStorage.setItem('aiTuruTamamlandi', 'evet');
      driverObj.destroy();
    },
    steps: [
      {
        element: '.buddy-tabs',
        popover: { title: 'AI Özet Sekmeleri 🗂️', description: 'Notunu analiz etmek için "Analiz Et", geçmiş özetlere ulaşmak için "Özetlerim" sekmesini kullan.', side: 'bottom', align: 'start' }
      },
      {
        element: '#dropZone',
        popover: { title: 'Dosya Yükleme 📁', description: 'PDF, Word, metin veya görsel dosyanı buraya sürükle ya da tıklayarak seç. Maksimum 50 MB.', side: 'top', align: 'center' }
      },
      {
        element: '.two-col',
        popover: { title: 'Analiz Araçları 🤖', description: 'Dosyayı yükledikten sonra sağ panelden özet, soru üretimi veya anahtar kavramlar gibi analiz türünü seçebilirsin.', side: 'top', align: 'center' }
      },
    ]
  });

  driverObj.drive();
}

window.addEventListener('load', () => {
  setTimeout(baslatAiTuru, 800);
});
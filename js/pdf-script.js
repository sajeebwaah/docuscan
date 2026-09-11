// PDF.js Worker কনফিগারেশন
if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// DOM এলিমেন্টস
const dropzone = document.getElementById('dropzone');
const pdfFileInput = document.getElementById('pdfFileInput');
const dropzoneContent = document.getElementById('dropzoneContent');
const pdfInfoCard = document.getElementById('pdfInfoCard');
const pdfFileName = document.getElementById('pdfFileName');
const pdfTotalPages = document.getElementById('pdfTotalPages');
const pdfFileSize = document.getElementById('pdfFileSize');
const removePdfBtn = document.getElementById('removePdfBtn');

const langSelect = document.getElementById('langSelect');
const convertPdfBtn = document.getElementById('convertPdfBtn');
const progressBox = document.getElementById('progressBox');
const progressStatus = document.getElementById('progressStatus');
const progressPercent = document.getElementById('progressPercent');
const progressFill = document.getElementById('progressFill');
const progressSub = document.getElementById('progressSub');

const outputText = document.getElementById('outputText');
const clearBtn = document.getElementById('clearBtn');
const downloadDocxBtn = document.getElementById('downloadDocxBtn');
const formatBtn = document.getElementById('formatBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadTxtBtn = document.getElementById('downloadTxtBtn');

let selectedPdfFile = null;
let loadedPdfDoc = null;

function updateActionButtonsState() {
  const hasText = outputText.value.trim().length > 0;
  clearBtn.disabled = !hasText;
  downloadDocxBtn.disabled = !hasText;
  formatBtn.disabled = !hasText;
  copyBtn.disabled = !hasText;
  downloadTxtBtn.disabled = !hasText;
}

outputText.addEventListener('input', updateActionButtonsState);

clearBtn.addEventListener('click', () => {
  outputText.value = '';
  updateActionButtonsState();
  outputText.focus();
});

// ড্র্যাগ অ্যান্ড ড্রপ
['dragenter', 'dragover'].forEach(eventName => {
  dropzone.addEventListener(eventName, (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach(eventName => {
  dropzone.addEventListener(eventName, (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
  });
});

dropzone.addEventListener('drop', (e) => {
  const dt = e.dataTransfer;
  const files = dt.files;
  if (files.length > 0) handlePdfFile(files[0]);
});

pdfFileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) handlePdfFile(e.target.files[0]);
});

// পিডিএফ ফাইল লোড ও ইনফো রিড
async function handlePdfFile(file) {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    alert('দয়া করে একটি বৈধ PDF (.pdf) ফাইল নির্বাচন করুন।');
    return;
  }

  selectedPdfFile = file;
  pdfFileName.innerText = file.name;
  pdfFileSize.innerText = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    loadedPdfDoc = await loadingTask.promise;

    pdfTotalPages.innerText = loadedPdfDoc.numPages;
    dropzoneContent.style.display = 'none';
    pdfInfoCard.style.display = 'flex';
    convertPdfBtn.disabled = false;
  } catch (err) {
    console.error('PDF লোড করতে সমস্যা:', err);
    alert('PDF ফাইলটি রিড করতে সমস্যা হয়েছে। ফাইলটি সুরক্ষিত বা ক্ষতিগ্রস্ত কি না যাচাই করুন।');
    resetPdfUpload();
  }
}

removePdfBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetPdfUpload();
});

function resetPdfUpload() {
  selectedPdfFile = null;
  loadedPdfDoc = null;
  pdfFileInput.value = '';
  pdfInfoCard.style.display = 'none';
  dropzoneContent.style.display = 'block';
  convertPdfBtn.disabled = true;
  progressBox.style.display = 'none';
  updateProgress(0, '', '');
}

/**
 * ফিক্সড ওয়ার্ড প্রসেসর স্টাইল টেক্সট ক্লিনার (ডুপ্লিকেট রিমুভড)
 */
function formatAsWordDocument(rawText) {
  if (!rawText) return '';

  let text = rawText.replace(/\r\n/g, '\n').trim();
  text = text.replace(/([\p{L}\p{N}]+)[-‐–—]\s*\n\s*([\p{L}\p{N}]+)/gu, '$1$2');

  const rawBlocks = text.split(/\n{2,}/);
  const formattedBlocks = [];

  rawBlocks.forEach(block => {
    const lines = block.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) return;

    const avgLen = lines.reduce((acc, l) => acc + l.length, 0) / lines.length;
    let currentParagraph = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      currentParagraph.push(line);

      // শুধু মাঝের লাইনে প্যারাগ্রাফ ব্রেক চেক করা হবে (শেষ লাইনে নয়)
      if (i < lines.length - 1) {
        const endsWithPunct = /[.!?।؟۔]$/.test(line);
        const isShortLine = line.length < avgLen * 0.75;

        if (endsWithPunct && isShortLine) {
          formattedBlocks.push(currentParagraph.join(' '));
          currentParagraph = [];
        }
      }
    }

    // লুপ শেষ হলে প্যারাগ্রাফ একবারই পুশ হবে
    if (currentParagraph.length > 0) {
      formattedBlocks.push(currentParagraph.join(' '));
    }
  });

  return formattedBlocks
    .map(p => p.replace(/\s+/g, ' ').trim())
    .filter(p => p.length > 0)
    .join('\n\n');
}

async function renderPageToCanvas(page, scale = 2.0) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.height = viewport.height;
  canvas.width = viewport.width;

  const renderContext = {
    canvasContext: context,
    viewport: viewport
  };

  await page.render(renderContext).promise;
  return canvas;
}

// মাল্টি-পেজ পিডিএফ ওসিআর মূল ফাংশন
convertPdfBtn.addEventListener('click', async () => {
  if (!loadedPdfDoc) return;

  const totalPages = loadedPdfDoc.numPages;
  const selectedLang = langSelect.value;

  convertPdfBtn.disabled = true;
  outputText.value = '';
  clearBtn.disabled = true;
  downloadDocxBtn.disabled = true;
  formatBtn.disabled = true;
  copyBtn.disabled = true;
  downloadTxtBtn.disabled = true;
  progressBox.style.display = 'block';

  let fullExtractedText = '';

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const overallPercent = Math.round(((pageNum - 1) / totalPages) * 100);
      updateProgress(overallPercent, `পৃষ্ঠা ${pageNum} / ${totalPages} প্রসেস হচ্ছে...`, `PDF থেকে পেজ রেন্ডার করা হচ্ছে...`);

      const page = await loadedPdfDoc.getPage(pageNum);
      const canvas = await renderPageToCanvas(page, 2.0);
      const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));

      updateProgress(overallPercent + 5, `পৃষ্ঠা ${pageNum} / ${totalPages} পড়া হচ্ছে...`, `Tesseract ইঞ্জিন টেক্সট এক্সট্রাক্ট করছে...`);

      const result = await Tesseract.recognize(
        imageBlob,
        selectedLang,
        {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              const pagePct = Math.round(m.progress * 100);
              const totalPct = Math.round(((pageNum - 1 + m.progress) / totalPages) * 100);
              updateProgress(totalPct, `পৃষ্ঠা ${pageNum} / ${totalPages} (${pagePct}%)`, `টেক্সট রিকগনিশন চলছে...`);
            }
          }
        }
      );

      const rawText = result.data.text.trim();
      const formattedPageText = formatAsWordDocument(rawText);

      const pageHeader = `=== পৃষ্ঠা ${pageNum} ===`;
      if (pageNum === 1) {
        fullExtractedText += `${pageHeader}\n\n${formattedPageText}`;
      } else {
        fullExtractedText += `\n\n\n${pageHeader}\n\n${formattedPageText}`;
      }

      outputText.value = fullExtractedText;
      updateActionButtonsState();
    }

    updateProgress(100, 'সম্পূর্ণ PDF প্রসেসিং সম্পন্ন হয়েছে!', `মোট ${totalPages} টি পৃষ্ঠা সফলভাবে পড়া হয়েছে।`);
  } catch (err) {
    console.error('PDF OCR সমস্যা:', err);
    updateProgress(0, 'প্রসেসিংয়ে ত্রুটি দেখা দিয়েছে!', 'আবার চেষ্টা করুন।');
  } finally {
    convertPdfBtn.disabled = false;
  }
});

function updateProgress(percent, statusText, subText) {
  progressFill.style.width = `${percent}%`;
  progressPercent.innerText = `${percent}%`;
  progressStatus.innerText = statusText;
  if (subText) progressSub.innerText = subText;
}

// "Word Format" বাটন
formatBtn.addEventListener('click', () => {
  if (!outputText.value) return;
  outputText.value = formatAsWordDocument(outputText.value);
  const span = formatBtn.querySelector('span');
  const originalText = span.innerText;
  span.innerText = 'Formatted!';
  setTimeout(() => { span.innerText = originalText; }, 1500);
});

// টেক্সট কপি বাটন
copyBtn.addEventListener('click', () => {
  if (!outputText.value) return;
  navigator.clipboard.writeText(outputText.value).then(() => {
    const span = copyBtn.querySelector('span');
    const originalText = span.innerText;
    span.innerText = 'Copied!';
    setTimeout(() => { span.innerText = originalText; }, 2000);
  });
});

// .txt ফাইল ডাউনলোড বাটন
downloadTxtBtn.addEventListener('click', () => {
  if (!outputText.value) return;
  const blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pdf_extracted_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

// Microsoft Word (.docx) ফাইল তৈরি ও ডাউনলোড
downloadDocxBtn.addEventListener('click', async () => {
  if (!outputText.value) return;

  const originalSpan = downloadDocxBtn.querySelector('span');
  const originalText = originalSpan.innerText;
  originalSpan.innerText = 'তৈরি হচ্ছে...';
  downloadDocxBtn.disabled = true;

  try {
    if (typeof docx !== 'undefined') {
      const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;

      const lines = outputText.value.split('\n');
      const docChildren = [];

      lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
          docChildren.push(new Paragraph({ text: "" }));
        } else if (trimmed.startsWith('=== পৃষ্ঠা') && trimmed.endsWith('===')) {
          docChildren.push(new Paragraph({
            text: trimmed,
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 280, after: 140 }
          }));
        } else {
          docChildren.push(new Paragraph({
            children: [new TextRun({ text: trimmed, size: 24 })],
            spacing: { after: 120 }
          }));
        }
      });

      const doc = new Document({
        sections: [{
          properties: {},
          children: docChildren
        }]
      });

      const blob = await Packer.toBlob(doc);
      saveBlobAsFile(blob, `extracted_document_${Date.now()}.docx`);
    } else {
      const htmlContent = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head><meta charset='utf-8'><title>Document</title></head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          ${outputText.value.replace(/\n/g, '<br>')}
        </body>
        </html>
      `;
      const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword' });
      saveBlobAsFile(blob, `extracted_document_${Date.now()}.doc`);
    }

    originalSpan.innerText = 'Downloaded!';
    setTimeout(() => {
      originalSpan.innerText = originalText;
      downloadDocxBtn.disabled = false;
    }, 1800);
  } catch (err) {
    console.error('Docx তৈরিতে ত্রুটি:', err);
    alert('Word ফাইল তৈরিতে সমস্যা হয়েছে। টেক্সট (.txt) ফাইল হিসেবে ডাউনলোড করতে পারেন।');
    originalSpan.innerText = originalText;
    downloadDocxBtn.disabled = false;
  }
});

function saveBlobAsFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

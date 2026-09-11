// DOM উপাদানসমূহ
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const dropzoneContent = document.getElementById('dropzoneContent');
const previewWrapper = document.getElementById('previewWrapper');
const imagePreview = document.getElementById('imagePreview');
const removeFileBtn = document.getElementById('removeFileBtn');
const filterToolbar = document.getElementById('filterToolbar');
const filterBtns = document.querySelectorAll('.filter-btn');

const langSelect = document.getElementById('langSelect');
const convertBtn = document.getElementById('convertBtn');
const progressBox = document.getElementById('progressBox');
const progressStatus = document.getElementById('progressStatus');
const progressPercent = document.getElementById('progressPercent');
const progressFill = document.getElementById('progressFill');

const outputText = document.getElementById('outputText');
const clearBtn = document.getElementById('clearBtn');
const formatBtn = document.getElementById('formatBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');

let rawImageSource = null;
let activeFilter = 'original';
let processedCanvas = null;

function updateActionButtonsState() {
  const hasText = outputText.value.trim().length > 0;
  clearBtn.disabled = !hasText;
  formatBtn.disabled = !hasText;
  copyBtn.disabled = !hasText;
  downloadBtn.disabled = !hasText;
}

outputText.addEventListener('input', updateActionButtonsState);

clearBtn.addEventListener('click', () => {
  outputText.value = '';
  updateActionButtonsState();
  outputText.focus();
});

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    applySelectedFilter();
  });
});

// ড্রপজোনে ক্লিক করলেই ফাইল ম্যানেজার খুলবে
dropzone.addEventListener('click', (e) => {
  if (e.target !== removeFileBtn) {
    fileInput.click();
  }
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) handleFile(e.target.files[0]);
});

// ক্লিপবোর্ড পেস্ট (Ctrl + V)
window.addEventListener('paste', (e) => {
  if (document.activeElement === outputText) return;
  const items = e.clipboardData?.items;
  if (!items) return;

  for (let i = 0; i < items.length; i++) {
    if (items[i].type.startsWith('image/')) {
      e.preventDefault();
      const file = items[i].getAsFile();
      if (file) handleFile(file);
      break;
    }
  }
});

// ড্র্যাগ অ্যান্ড ড্রপ
['dragenter', 'dragover'].forEach(name => {
  dropzone.addEventListener(name, (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach(name => {
  dropzone.addEventListener(name, (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
  });
});

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
});

// ফাইল প্রসেসিং ও HEIC হ্যান্ডলিং
async function handleFile(file) {
  const isHeic = file.type === 'image/heic' || file.type === 'image/heif' || /\.(heic|heif)$/i.test(file.name);
  const isImage = file.type.startsWith('image/') || isHeic || /\.(avif|webp|jpeg|jpg|png|bmp)$/i.test(file.name);

  if (!isImage) {
    alert('দয়া করে সঠিক ছবি ফাইল নির্বাচন করুন।');
    return;
  }

  let processedBlob = file;

  if (isHeic && typeof heic2any !== 'undefined') {
    progressBox.style.display = 'block';
    updateProgress(10, 'HEIC ছবি রূপান্তর করা হচ্ছে...');
    try {
      const conversionResult = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.92
      });
      processedBlob = Array.isArray(conversionResult) ? conversionResult[0] : conversionResult;
      updateProgress(100, 'HEIC প্রস্তুত!');
      setTimeout(() => { progressBox.style.display = 'none'; }, 600);
    } catch (error) {
      console.error(error);
      alert('HEIC ফাইল রূপান্তর করতে সমস্যা হয়েছে।');
      progressBox.style.display = 'none';
      return;
    }
  }

  const imgUrl = URL.createObjectURL(processedBlob);
  const img = new Image();
  img.onload = () => {
    rawImageSource = img;
    activeFilter = 'original';
    filterBtns.forEach(b => b.classList.toggle('active', b.dataset.filter === 'original'));
    applySelectedFilter();

    dropzoneContent.style.display = 'none';
    previewWrapper.style.display = 'flex';
    filterToolbar.style.display = 'flex';
    convertBtn.disabled = false;
  };
  img.src = imgUrl;
}

// Otsu থ্রেশহোল্ড হিসাব
function calculateOtsuThreshold(grayData, totalPixels) {
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < totalPixels; i++) histogram[grayData[i]]++;

  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * histogram[i];

  let sumBackground = 0;
  let weightBackground = 0;
  let weightForeground = 0;
  let maxVariance = 0;
  let bestThreshold = 128;

  for (let t = 0; t < 256; t++) {
    weightBackground += histogram[t];
    if (weightBackground === 0) continue;
    weightForeground = totalPixels - weightBackground;
    if (weightForeground === 0) break;

    sumBackground += t * histogram[t];
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sumAll - sumBackground) / weightForeground;

    const varianceBetween = weightBackground * weightForeground * Math.pow(meanBackground - meanForeground, 2);
    if (varianceBetween > maxVariance) {
      maxVariance = varianceBetween;
      bestThreshold = t;
    }
  }
  return bestThreshold;
}

// ফিল্টার প্রয়োগ
function applySelectedFilter() {
  if (!rawImageSource) return;

  const canvas = document.createElement('canvas');
  canvas.width = rawImageSource.naturalWidth || rawImageSource.width;
  canvas.height = rawImageSource.naturalHeight || rawImageSource.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(rawImageSource, 0, 0);

  if (activeFilter === 'original') {
    processedCanvas = canvas;
    imagePreview.src = canvas.toDataURL('image/jpeg', 0.92);
    return;
  }

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  const totalPixels = canvas.width * canvas.height;
  const grayArray = new Uint8Array(totalPixels);

  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    grayArray[j] = gray;
  }

  if (activeFilter === 'enhance') {
    const factor = 1.35;
    for (let i = 0, j = 0; i < data.length; i += 4, j++) {
      let g = grayArray[j];
      g = Math.min(255, Math.max(0, factor * (g - 128) + 128));
      data[i] = g;
      data[i + 1] = g;
      data[i + 2] = g;
    }
  } else if (activeFilter === 'binary') {
    const threshold = calculateOtsuThreshold(grayArray, totalPixels);
    for (let i = 0; i < data.length; i += 4) {
      const binarized = (grayArray[i / 4] > threshold) ? 255 : 0;
      data[i] = binarized;
      data[i + 1] = binarized;
      data[i + 2] = binarized;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  processedCanvas = canvas;
  imagePreview.src = canvas.toDataURL('image/png');
}

removeFileBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  rawImageSource = null;
  processedCanvas = null;
  fileInput.value = '';
  imagePreview.src = '';
  previewWrapper.style.display = 'none';
  filterToolbar.style.display = 'none';
  dropzoneContent.style.display = 'block';
  convertBtn.disabled = true;
  progressBox.style.display = 'none';
  updateProgress(0, '');
});

// লাইনব্রেক ও প্যারাগ্রাফ ক্লিনার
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

      if (i < lines.length - 1) {
        const endsWithPunct = /[.!?।؟۔]$/.test(line);
        const isShortLine = line.length < avgLen * 0.75;

        if (endsWithPunct && isShortLine) {
          formattedBlocks.push(currentParagraph.join(' '));
          currentParagraph = [];
        }
      }
    }

    if (currentParagraph.length > 0) {
      formattedBlocks.push(currentParagraph.join(' '));
    }
  });

  return formattedBlocks
    .map(p => p.replace(/\s+/g, ' ').trim())
    .filter(p => p.length > 0)
    .join('\n\n');
}

// টেক্সট কনভার্সন ফাংশন (২ গুণ স্কেল আপ ও PSM 6 যুক্ত)
convertBtn.addEventListener('click', async () => {
  if (!processedCanvas && !rawImageSource) return;

  const selectedLang = langSelect.value;
  const imageToScan = processedCanvas || rawImageSource;

  convertBtn.disabled = true;
  outputText.value = '';
  clearBtn.disabled = true;
  formatBtn.disabled = true;
  copyBtn.disabled = true;
  downloadBtn.disabled = true;
  progressBox.style.display = 'block';
  updateProgress(5, 'ইঞ্জিন প্রস্তুত হচ্ছে...');

  try {
    // ছোট ফন্ট স্পষ্ট পড়ার জন্য ২ গুণ বড় করা
    const scale = 2.0;
    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = imageToScan.width * scale;
    scaledCanvas.height = imageToScan.height * scale;
    const sCtx = scaledCanvas.getContext('2d');
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(imageToScan, 0, 0, scaledCanvas.width, scaledCanvas.height);

    const result = await Tesseract.recognize(
      scaledCanvas,
      selectedLang,
      {
        tessedit_pageseg_mode: '6', // প্যারাগ্রাফ ও কলামের ব্লক মোড
        logger: (m) => {
          if (m.status === 'recognizing text') {
            const pct = Math.round(m.progress * 100);
            updateProgress(pct, `টেক্সট পড়া হচ্ছে: ${pct}%`);
          } else if (m.status === 'loading language traineddata') {
            updateProgress(25, 'ভাষার ডেটা লোড হচ্ছে...');
          } else {
            updateProgress(45, m.status);
          }
        }
      }
    );

    const rawOcrText = result.data.text.trim();
    outputText.value = formatAsWordDocument(rawOcrText);
    updateProgress(100, 'সম্পন্ন হয়েছে!');

    if (outputText.value.length > 0) {
      updateActionButtonsState();
    } else {
      outputText.value = 'ছবিতে কোনো টেক্সট শনাক্ত করা যায়নি। "পিওর B&W" ফিল্টার দিয়ে আবার চেষ্টা করুন।';
      clearBtn.disabled = false;
    }
  } catch (err) {
    console.error(err);
    updateProgress(0, 'প্রসেসিংয়ে সমস্যা হয়েছে! আবার চেষ্টা করুন।');
  } finally {
    convertBtn.disabled = false;
  }
});

function updateProgress(percent, text) {
  progressFill.style.width = `${percent}%`;
  progressPercent.innerText = `${percent}%`;
  progressStatus.innerText = text;
}

formatBtn.addEventListener('click', () => {
  if (!outputText.value) return;
  outputText.value = formatAsWordDocument(outputText.value);
  const span = formatBtn.querySelector('span');
  const originalText = span.innerText;
  span.innerText = 'Formatted!';
  setTimeout(() => { span.innerText = originalText; }, 1500);
});

copyBtn.addEventListener('click', () => {
  if (!outputText.value) return;
  navigator.clipboard.writeText(outputText.value).then(() => {
    const span = copyBtn.querySelector('span');
    const originalText = span.innerText;
    span.innerText = 'Copied!';
    setTimeout(() => { span.innerText = originalText; }, 2000);
  });
});

downloadBtn.addEventListener('click', () => {
  if (!outputText.value) return;
  const blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `extracted_text_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});
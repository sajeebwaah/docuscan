import { AutoModel, AutoProcessor, RawImage, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.0';

env.allowLocalModels = false;

// DOM এলিমেন্টস
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const dropzoneContent = document.getElementById('dropzoneContent');
const previewWrapper = document.getElementById('previewWrapper');
const imagePreview = document.getElementById('imagePreview');
const removeFileBtn = document.getElementById('removeFileBtn');

const removeBgBtn = document.getElementById('removeBgBtn');
const progressBox = document.getElementById('progressBox');
const progressStatus = document.getElementById('progressStatus');
const progressPercent = document.getElementById('progressPercent');
const progressFill = document.getElementById('progressFill');
const progressSub = document.getElementById('progressSub');

const outputCanvas = document.getElementById('outputCanvas');
const placeholderText = document.getElementById('placeholderText');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const open4RModalBtn = document.getElementById('open4RModalBtn');

// ব্যাকগ্রাউন্ড কাস্টমাইজেশন এলিমেন্টস
const bgOptionsToolbar = document.getElementById('bgOptionsToolbar');
const bgColorBtns = document.querySelectorAll('.bg-color-btn');
const customColorPicker = document.getElementById('customColorPicker');
const customBgFileInput = document.getElementById('customBgFileInput');

// 4R মোডাল এলিমেন্টস
const print4RModal = document.getElementById('print4RModal');
const close4RModalBtn = document.getElementById('close4RModalBtn');
const photoLayoutSelect = document.getElementById('photoLayoutSelect');
const sheet4RArea = document.getElementById('sheet4RArea');
const print4RNowBtn = document.getElementById('print4RNowBtn');

let currentBlob = null;
let model = null;
let processor = null;

let foregroundImageCanvas = null; // স্বচ্ছ কাটআউট ক্যানভাস
let activeBgType = 'transparent';  // 'transparent' | 'color' | 'image'
let activeBgValue = '';            // হেক্স কালার কোড বা Image Object

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) handleFile(e.target.files[0]);
});

window.addEventListener('paste', (e) => {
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

['dragenter', 'dragover'].forEach(n => dropzone.addEventListener(n, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); }));
['dragleave', 'drop'].forEach(n => dropzone.addEventListener(n, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); }));

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
});

async function handleFile(file) {
  const isHeic = file.type === 'image/heic' || file.type === 'image/heif' || /\.(heic|heif)$/i.test(file.name);
  let processedBlob = file;

  if (isHeic && typeof heic2any !== 'undefined') {
    progressBox.style.display = 'block';
    progressStatus.innerText = 'HEIC ছবি রূপান্তর হচ্ছে...';
    try {
      const conversionResult = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
      processedBlob = Array.isArray(conversionResult) ? conversionResult[0] : conversionResult;
      progressBox.style.display = 'none';
    } catch (error) {
      alert('HEIC কনভার্ট করতে সমস্যা হয়েছে।');
      progressBox.style.display = 'none';
      return;
    }
  }

  currentBlob = processedBlob;
  imagePreview.src = URL.createObjectURL(processedBlob);
  dropzoneContent.style.display = 'none';
  previewWrapper.style.display = 'flex';
  removeBgBtn.disabled = false;

  outputCanvas.style.display = 'none';
  bgOptionsToolbar.style.display = 'none';
  placeholderText.style.display = 'block';
  downloadPngBtn.disabled = true;
  open4RModalBtn.disabled = true;
}

removeFileBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  currentBlob = null;
  fileInput.value = '';
  imagePreview.src = '';
  previewWrapper.style.display = 'none';
  dropzoneContent.style.display = 'block';
  removeBgBtn.disabled = true;
  progressBox.style.display = 'none';
  outputCanvas.style.display = 'none';
  bgOptionsToolbar.style.display = 'none';
  placeholderText.style.display = 'block';
  downloadPngBtn.disabled = true;
  open4RModalBtn.disabled = true;
});

// ব্যাকগ্রাউন্ড রিমুভাল
removeBgBtn.addEventListener('click', async () => {
  if (!currentBlob) return;

  removeBgBtn.disabled = true;
  progressBox.style.display = 'block';
  updateProgress(10, 'এআই মডেল প্রস্তুত হচ্ছে...', 'মডেল ক্যাশে লোড হচ্ছে...');

  try {
    const model_id = 'briaai/RMBG-1.4';

    if (!model || !processor) {
      model = await AutoModel.from_pretrained(model_id, {
        progress_callback: (p) => {
          if (p.status === 'progress') {
            const pct = Math.round(p.progress || 0);
            updateProgress(pct, `মডেল ডাউনলোড হচ্ছে: ${pct}%`, `${p.file || ''}`);
          }
        }
      });
      processor = await AutoProcessor.from_pretrained(model_id);
    }

    updateProgress(65, 'ছবি এনালাইসিস করা হচ্ছে...', 'আলফা ম্যাটিং ও পিক্সেল সেগমেন্টেশন চলছে...');

    const image = await RawImage.fromBlob(currentBlob);
    const { pixel_values } = await processor(image);
    const { output } = await model({ input: pixel_values });

    updateProgress(88, 'ট্রান্সপারেন্ট ইমেজ তৈরি হচ্ছে...', 'ফোরগ্রাউন্ড আলাদা করা হচ্ছে...');

    const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(image.width, image.height);

    // স্বচ্ছ ফোরগ্রাউন্ড ক্যানভাস সংরক্ষণ
    foregroundImageCanvas = document.createElement('canvas');
    foregroundImageCanvas.width = image.width;
    foregroundImageCanvas.height = image.height;
    const ctx = foregroundImageCanvas.getContext('2d');

    ctx.drawImage(image.toCanvas(), 0, 0);
    const pixelData = ctx.getImageData(0, 0, image.width, image.height);

    for (let i = 0; i < mask.data.length; ++i) {
      pixelData.data[4 * i + 3] = mask.data[i];
    }
    ctx.putImageData(pixelData, 0, 0);

    // ডিফল্ট স্বচ্ছ ব্যাকগ্রাউন্ডে রেন্ডার
    activeBgType = 'transparent';
    renderFinalComposedImage();

    outputCanvas.style.display = 'block';
    bgOptionsToolbar.style.display = 'flex';
    placeholderText.style.display = 'none';

    updateProgress(100, 'সম্পন্ন হয়েছে!', 'স্বচ্ছ PNG ইমেজ প্রস্তুত।');
    downloadPngBtn.disabled = false;
    open4RModalBtn.disabled = false;

  } catch (err) {
    console.error('BG Removal Error:', err);
    updateProgress(0, 'প্রসেসিংয়ে ত্রুটি হয়েছে!', 'আবার চেষ্টা করুন।');
  } finally {
    removeBgBtn.disabled = false;
  }
});

/**
 * ব্যাকগ্রাউন্ড এবং ফোরগ্রাউন্ড মার্জ করে ফাইনাল ক্যানভাসে আঁকা
 */
function renderFinalComposedImage() {
  if (!foregroundImageCanvas) return;

  outputCanvas.width = foregroundImageCanvas.width;
  outputCanvas.height = foregroundImageCanvas.height;
  const ctx = outputCanvas.getContext('2d');

  ctx.clearRect(0, 0, outputCanvas.width, outputCanvas.height);

  if (activeBgType === 'color') {
    ctx.fillStyle = activeBgValue;
    ctx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
  } else if (activeBgType === 'image' && activeBgValue) {
    // কাস্টম ব্যাকগ্রাউন্ড ইমেজকে ক্যানভাসের মাপে ফিট করে আঁকা
    ctx.drawImage(activeBgValue, 0, 0, outputCanvas.width, outputCanvas.height);
  }

  // উপরে কাটা ছবি বসানো
  ctx.drawImage(foregroundImageCanvas, 0, 0);
}

// কালার বাটন হ্যান্ডলার
bgColorBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    bgColorBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const bgVal = btn.dataset.bg;
    if (bgVal === 'transparent') {
      activeBgType = 'transparent';
    } else {
      activeBgType = 'color';
      activeBgValue = bgVal;
    }
    renderFinalComposedImage();
  });
});

// কাস্টম কালার পিকার
customColorPicker.addEventListener('input', (e) => {
  bgColorBtns.forEach(b => b.classList.remove('active'));
  activeBgType = 'color';
  activeBgValue = e.target.value;
  renderFinalComposedImage();
});

// কাস্টম ব্যাকগ্রাউন্ড ইমেজ আপলোড
customBgFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const img = new Image();
  img.onload = () => {
    bgColorBtns.forEach(b => b.classList.remove('active'));
    activeBgType = 'image';
    activeBgValue = img;
    renderFinalComposedImage();
  };
  img.src = URL.createObjectURL(file);
});

// ডাউনলোড বাটন
downloadPngBtn.addEventListener('click', () => {
  const ext = activeBgType === 'transparent' ? 'png' : 'jpg';
  const mime = activeBgType === 'transparent' ? 'image/png' : 'image/jpeg';
  const url = outputCanvas.toDataURL(mime, 0.95);

  const a = document.createElement('a');
  a.href = url;
  a.download = `custom_bg_${Date.now()}.${ext}`;
  a.click();
});

function updateProgress(percent, statusText, subText = '') {
  progressFill.style.width = `${percent}%`;
  progressPercent.innerText = `${percent}%`;
  progressStatus.innerText = statusText;
  if (subText) progressSub.innerText = subText;
}

// ---------------- 4R প্রিন্ট শীট হ্যান্ডলিং ----------------

open4RModalBtn.addEventListener('click', () => {
  print4RModal.style.display = 'flex';
  render4RSheet(photoLayoutSelect.value);
});

close4RModalBtn.addEventListener('click', () => {
  print4RModal.style.display = 'none';
});

print4RModal.addEventListener('click', (e) => {
  if (e.target === print4RModal) print4RModal.style.display = 'none';
});

photoLayoutSelect.addEventListener('change', (e) => {
  render4RSheet(e.target.value);
});

function render4RSheet(layout) {
  sheet4RArea.innerHTML = '';
  sheet4RArea.className = `sheet-4r layout-${layout}`;

  const currentImgDataUrl = outputCanvas.toDataURL('image/jpeg', 0.95);

  if (layout === 'single') {
    const img = document.createElement('img');
    img.src = currentImgDataUrl;
    sheet4RArea.appendChild(img);
  } else if (layout === 'passport') {
    // ৪টি পাসপোর্ট সাইজ ছবি
    for (let i = 0; i < 4; i++) {
      const item = document.createElement('div');
      item.className = 'print-item';
      const img = document.createElement('img');
      img.src = currentImgDataUrl;
      item.appendChild(img);
      sheet4RArea.appendChild(item);
    }
  } else if (layout === 'passport_eight') {
    // ৮টি পাসপোর্ট সাইজ ছবি
    for (let i = 0; i < 8; i++) {
      const item = document.createElement('div');
      item.className = 'print-item';
      const img = document.createElement('img');
      img.src = currentImgDataUrl;
      item.appendChild(img);
      sheet4RArea.appendChild(item);
    }
  }
}

print4RNowBtn.addEventListener('click', () => {
  window.print();
});
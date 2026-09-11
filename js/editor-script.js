/* ==========================================================================
   ১. Transformers লাইব্রেরি ইমপোর্ট
   ========================================================================== */
import { AutoModel, AutoProcessor, RawImage, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.0';

env.allowLocalModels = false;

/* ==========================================================================
   ২. DOM এলিমেন্টস ক্যাশিং
   ========================================================================== */
const canvas = document.getElementById('editorCanvas');
const ctx = canvas.getContext('2d');

const imageInput = document.getElementById('imageInput');
const removeBgBtn = document.getElementById('removeBgBtn');
const restoreBgBtn = document.getElementById('restoreBgBtn');

const progressBox = document.getElementById('progressBox');
const progressStatus = document.getElementById('progressStatus');
const progressPercent = document.getElementById('progressPercent');
const progressFill = document.getElementById('progressFill');
const progressSub = document.getElementById('progressSub');

// ব্যাকগ্রাউন্ড কাস্টমাইজেশন এলিমেন্টস
const bgOptionsToolbar = document.getElementById('bgOptionsToolbar');
const bgColorBtns = document.querySelectorAll('.bg-color-btn');
const customColorPicker = document.getElementById('customColorPicker');
const customBgFileInput = document.getElementById('customBgFileInput');

// রোটেট ও ফ্লিপ
const rotateLeft90Btn = document.getElementById('rotateLeft90Btn');
const rotateRight90Btn = document.getElementById('rotateRight90Btn');
const flipHBtn = document.getElementById('flipHBtn');
const rotateAngleRange = document.getElementById('rotateAngleRange');
const rotateAngleVal = document.getElementById('rotateAngleVal');
const resetRotateBtn = document.getElementById('resetRotateBtn');

// ক্রপ এলিমেন্টস
const cropCustomBtn = document.getElementById('cropCustomBtn');
const cropPassportBtn = document.getElementById('cropPassportBtn');
const cropSquareBtn = document.getElementById('cropSquareBtn');
const cropActionRow = document.getElementById('cropActionRow');
const applyCropBtn = document.getElementById('applyCropBtn');
const cancelCropBtn = document.getElementById('cancelCropBtn');
const cropHint = document.getElementById('cropHint');

// ফিল্টারস
const contrastRange = document.getElementById('contrastRange');
const contrastVal = document.getElementById('contrastVal');
const sharpnessRange = document.getElementById('sharpnessRange');
const sharpnessVal = document.getElementById('sharpnessVal');

const redRange = document.getElementById('redRange');
const redVal = document.getElementById('redVal');
const greenRange = document.getElementById('greenRange');
const greenVal = document.getElementById('greenVal');
const blueRange = document.getElementById('blueRange');
const blueVal = document.getElementById('blueVal');

// জুম
const zoomRange = document.getElementById('zoomRange');
const zoomVal = document.getElementById('zoomVal');
const resetZoomBtn = document.getElementById('resetZoomBtn');

// ওয়াটারমার্ক
const wmOverlayInput = document.getElementById('wmOverlayInput');
const wmScaleRange = document.getElementById('wmScaleRange');
const wmScaleVal = document.getElementById('wmScaleVal');
const wmOpacityRange = document.getElementById('wmOpacityRange');
const wmOpacityVal = document.getElementById('wmOpacityVal');

// A4 প্রিন্ট মোডাল
const openA4ModalBtn = document.getElementById('openA4ModalBtn');
const a4PrintModal = document.getElementById('a4PrintModal');
const closeA4ModalBtn = document.getElementById('closeA4ModalBtn');
const a4RowCountInput = document.getElementById('a4RowCountInput');
const totalPhotosCount = document.getElementById('totalPhotosCount');
const a4PrintSheet = document.getElementById('a4PrintSheet');
const printNowBtn = document.getElementById('printNowBtn');

// 4R প্রিন্ট মোডাল
const open4RModalBtn = document.getElementById('open4RModalBtn');
const print4RModal = document.getElementById('print4RModal');
const close4RModalBtn = document.getElementById('close4RModalBtn');
const photoLayoutSelect = document.getElementById('photoLayoutSelect');
const sheet4RArea = document.getElementById('sheet4RArea');
const print4RNowBtn = document.getElementById('print4RNowBtn');

const downloadEditedBtn = document.getElementById('downloadEditedBtn');

// লাইভ ক্যামেরা এলিমেন্টস
const openCameraBtn = document.getElementById('openCameraBtn');
const cameraModal = document.getElementById('cameraModal');
const closeCameraModalBtn = document.getElementById('closeCameraModalBtn');
const cameraVideo = document.getElementById('cameraVideo');
const capturePhotoBtn = document.getElementById('capturePhotoBtn');
let cameraStream = null;
/* ==========================================================================
   ৩. গ্লোবাল স্টেট ও ভ্যারিয়েবল
   ========================================================================== */
let originalImage = null;
let currentBlob = null;
let model = null;
let processor = null;
let processedBgCanvas = null;
let watermarkImage = null;

// অভ্যন্তরীণ ইমেজ জুম ও পজিশন (ক্রপ বক্স স্থির রেখে ইমেজ জুম)
let imgScale = 1.0;
let imgOffsetX = 0;
let imgOffsetY = 0;

// পেছনের ব্যাকগ্রাউন্ড কাস্টমাইজেশন স্টেট
let activeBgType = 'transparent';
let activeBgValue = '';

// রোটেশন স্টেট
let currentAngle = 0;
let isFlippedH = false;

// ক্রপ স্টেট
let cropMode = null;
let isDrawingCrop = false;
let isMovingCrop = false;
let cropBox = { x: 0, y: 0, w: 0, h: 0 };
let cropDragStart = { x: 0, y: 0 };

// ওয়াটারমার্ক স্টেট
let wmState = {
  x: 40,
  y: 40,
  width: 150,
  height: 150,
  scale: 1.0,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0
};

function updateProgress(percent, statusText, subText = '') {
  progressFill.style.width = `${percent}%`;
  progressPercent.innerText = `${percent}%`;
  progressStatus.innerText = statusText;
  if (subText) progressSub.innerText = subText;
}

/* ==========================================================================
   ৪. মাউস কোঅর্ডিনেট ও হিট-টেস্ট ফাংশন
   ========================================================================== */
function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;

  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

function isInsideCropBox(x, y) {
  const minX = Math.min(cropBox.x, cropBox.x + cropBox.w);
  const maxX = Math.max(cropBox.x, cropBox.x + cropBox.w);
  const minY = Math.min(cropBox.y, cropBox.y + cropBox.h);
  const maxY = Math.max(cropBox.y, cropBox.y + cropBox.h);

  return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

function isInsideWm(x, y) {
  if (!watermarkImage) return false;
  const w = wmState.width * wmState.scale;
  const h = wmState.height * wmState.scale;
  return x >= wmState.x && x <= wmState.x + w && y >= wmState.y && y <= wmState.y + h;
}

/* ==========================================================================
   ৫. পিক্সেল প্রসেসিং (Contrast, Sharpness, RGB)
   ========================================================================== */
function applySharpen(imageData, mix) {
  const w = imageData.width;
  const h = imageData.height;
  const src = imageData.data;
  const output = ctx.createImageData(w, h);
  const dst = output.data;

  const k = mix * 0.5;
  const center = 1 + (4 * k);
  const edge = -k;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top    = ((y - 1) * w + x) * 4 + c;
        const bottom = ((y + 1) * w + x) * 4 + c;
        const left   = (y * w + (x - 1)) * 4 + c;
        const right  = (y * w + (x + 1)) * 4 + c;

        const val = src[idx + c] * center + (src[top] + src[bottom] + src[left] + src[right]) * edge;
        dst[idx + c] = Math.min(255, Math.max(0, val));
      }
      dst[idx + 3] = src[idx + 3];
    }
  }
  return output;
}

function applyPixelManipulations(imageData) {
  const d = imageData.data;
  const contrastInput = parseFloat(contrastRange.value);
  const rOffset = parseInt(redRange.value, 10);
  const gOffset = parseInt(greenRange.value, 10);
  const bOffset = parseInt(blueRange.value, 10);

  if (contrastInput === 100 && rOffset === 0 && gOffset === 0 && bOffset === 0) return imageData;

  const factor = (contrastInput / 100);

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;

    let r = factor * (d[i] + rOffset - 128) + 128;
    let g = factor * (d[i + 1] + gOffset - 128) + 128;
    let b = factor * (d[i + 2] + bOffset - 128) + 128;

    d[i]     = Math.min(255, Math.max(0, r));
    d[i + 1] = Math.min(255, Math.max(0, g));
    d[i + 2] = Math.min(255, Math.max(0, b));
  }
  return imageData;
}

/* ==========================================================================
   ৬. কোর রেন্ডারিং ইঞ্জিন
   ========================================================================== */
function renderCanvas() {
  const baseImg = processedBgCanvas ? processedBgCanvas : originalImage;
  if (!baseImg) return;

  const srcW = baseImg.naturalWidth || baseImg.width;
  const srcH = baseImg.naturalHeight || baseImg.height;

  const rad = (currentAngle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));

  const newW = Math.round(srcW * cos + srcH * sin);
  const newH = Math.round(srcW * sin + srcH * cos);

  canvas.width = newW;
  canvas.height = newH;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // পেছনের ব্যাকগ্রাউন্ড কালার বা কাস্টম ইমেজ
  if (processedBgCanvas) {
    if (activeBgType === 'color' && activeBgValue) {
      ctx.fillStyle = activeBgValue;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (activeBgType === 'image' && activeBgValue) {
      ctx.drawImage(activeBgValue, 0, 0, canvas.width, canvas.height);
    }
  }

  ctx.save();

  // সেন্টার ট্রান্সফর্ম ও অভ্যন্তরীণ ইমেজ জুম
  ctx.translate(canvas.width / 2 + imgOffsetX, canvas.height / 2 + imgOffsetY);
  ctx.scale(imgScale, imgScale);
  ctx.rotate(rad);
  if (isFlippedH) ctx.scale(-1, 1);
  ctx.drawImage(baseImg, -srcW / 2, -srcH / 2);

  ctx.restore();

  // ফিল্টার প্রয়োগ
  const contrastInput = parseFloat(contrastRange.value);
  const rOffset = parseInt(redRange.value, 10);
  const gOffset = parseInt(greenRange.value, 10);
  const bOffset = parseInt(blueRange.value, 10);
  const sharpnessVal = parseFloat(sharpnessRange.value);

  if (contrastInput !== 100 || rOffset !== 0 || gOffset !== 0 || bOffset !== 0 || sharpnessVal > 0) {
    let imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    imgData = applyPixelManipulations(imgData);
    if (sharpnessVal > 0) imgData = applySharpen(imgData, sharpnessVal / 100);
    ctx.putImageData(imgData, 0, 0);
  }

  // ওয়াটারমার্ক ড্র
  if (watermarkImage) {
    ctx.save();
    ctx.globalAlpha = parseFloat(wmOpacityRange.value);
    const finalW = wmState.width * wmState.scale;
    const finalH = wmState.height * wmState.scale;
    ctx.drawImage(watermarkImage, wmState.x, wmState.y, finalW, finalH);
    ctx.restore();
  }

  // ক্রপ ওভারলে ও বক্স ড্র (ইমেজ জুমের বাইরে অপরিবর্তিত থাকবে)
  if (cropMode && (cropBox.w !== 0 || cropBox.h !== 0)) {
    ctx.save();

    const bx = cropBox.w < 0 ? cropBox.x + cropBox.w : cropBox.x;
    const by = cropBox.h < 0 ? cropBox.y + cropBox.h : cropBox.y;
    const bw = Math.abs(cropBox.w);
    const bh = Math.abs(cropBox.h);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, canvas.width, by);
    ctx.fillRect(0, by, bx, bh);
    ctx.fillRect(bx + bw, by, canvas.width - (bx + bw), bh);
    ctx.fillRect(0, by + bh, canvas.width, canvas.height - (by + bh));

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(bx, by, bw, bh);

    ctx.restore();
  }
}

/* ==========================================================================
   ৭. ইভেন্ট লিসেনার্স
   ========================================================================== */

// ছবি লোড
imageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    currentBlob = file;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        originalImage = img;
        processedBgCanvas = null;
        restoreBgBtn.style.display = 'none';
        bgOptionsToolbar.style.display = 'none';
        activeBgType = 'transparent';
        activeBgValue = '';
        removeBgBtn.disabled = false;
        removeBgBtn.innerHTML = '✂️ ব্যাকগ্রাউন্ড রিমুভ';
        progressBox.style.display = 'none';
        resetRotateBtn.click();
        resetZoomBtn.click();
        renderCanvas();
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }
});

// AI ব্যাকগ্রাউন্ড রিমুভার
removeBgBtn.addEventListener('click', async () => {
  if (!currentBlob) return alert('দয়া করে প্রথমে ছবি আপলোড করুন!');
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
            updateProgress(pct, `মডেল ডাউনলোড: ${pct}%`, `${p.file || ''}`);
          }
        }
      });
      processor = await AutoProcessor.from_pretrained(model_id);
    }

    updateProgress(65, 'ছবি প্রসেসিং হচ্ছে...', 'আলফা ম্যাটিং চলছে...');
    const image = await RawImage.fromBlob(currentBlob);
    const { pixel_values } = await processor(image);
    const { output } = await model({ input: pixel_values });

    updateProgress(88, 'কাটআউট আলাদা হচ্ছে...', 'স্বচ্ছ পিএনজি প্রস্তুত হচ্ছে...');
    const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(image.width, image.height);

    processedBgCanvas = document.createElement('canvas');
    processedBgCanvas.width = image.width;
    processedBgCanvas.height = image.height;
    const tempCtx = processedBgCanvas.getContext('2d');

    tempCtx.drawImage(image.toCanvas(), 0, 0);
    const pixelData = tempCtx.getImageData(0, 0, image.width, image.height);
    for (let i = 0; i < mask.data.length; ++i) {
      pixelData.data[4 * i + 3] = mask.data[i];
    }
    tempCtx.putImageData(pixelData, 0, 0);

    updateProgress(100, 'সম্পন্ন হয়েছে!', 'স্বচ্ছ PNG তৈরি হয়েছে।');
    removeBgBtn.innerHTML = '✅ রিমুভ সম্পন্ন';
    restoreBgBtn.style.display = 'inline-block';
    bgOptionsToolbar.style.display = 'flex';

    renderCanvas();
  } catch (err) {
    console.error(err);
    updateProgress(0, 'ত্রুটি হয়েছে!', 'আবার চেষ্টা করুন।');
  } finally {
    removeBgBtn.disabled = false;
  }
});

restoreBgBtn.addEventListener('click', () => {
  processedBgCanvas = null;
  restoreBgBtn.style.display = 'none';
  bgOptionsToolbar.style.display = 'none';
  activeBgType = 'transparent';
  activeBgValue = '';
  removeBgBtn.innerHTML = '✂️ ব্যাকগ্রাউন্ড রিমুভ';
  progressBox.style.display = 'none';
  renderCanvas();
});

// ব্যাকগ্রাউন্ড প্রিসেট কালার
bgColorBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    bgColorBtns.forEach(b => b.style.outline = 'none');
    btn.style.outline = '2px solid #0284c7';

    const bgVal = btn.dataset.bg;
    if (bgVal === 'transparent') {
      activeBgType = 'transparent';
      activeBgValue = '';
    } else {
      activeBgType = 'color';
      activeBgValue = bgVal;
    }
    renderCanvas();
  });
});

// কাস্টম কালার পিকার
customColorPicker.addEventListener('input', (e) => {
  bgColorBtns.forEach(b => b.style.outline = 'none');
  activeBgType = 'color';
  activeBgValue = e.target.value;
  renderCanvas();
});

// কাস্টম ব্যাকগ্রাউন্ড ফাইল
customBgFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const img = new Image();
  img.onload = () => {
    bgColorBtns.forEach(b => b.style.outline = 'none');
    activeBgType = 'image';
    activeBgValue = img;
    renderCanvas();
  };
  img.src = URL.createObjectURL(file);
});

// রোটেশন ও ফ্লিপ
rotateLeft90Btn.addEventListener('click', () => {
  currentAngle = (currentAngle - 90) % 360;
  rotateAngleRange.value = currentAngle;
  rotateAngleVal.innerText = `${currentAngle}°`;
  renderCanvas();
});

rotateRight90Btn.addEventListener('click', () => {
  currentAngle = (currentAngle + 90) % 360;
  rotateAngleRange.value = currentAngle;
  rotateAngleVal.innerText = `${currentAngle}°`;
  renderCanvas();
});

flipHBtn.addEventListener('click', () => {
  isFlippedH = !isFlippedH;
  renderCanvas();
});

rotateAngleRange.addEventListener('input', () => {
  currentAngle = parseInt(rotateAngleRange.value, 10);
  rotateAngleVal.innerText = `${currentAngle}°`;
  renderCanvas();
});

resetRotateBtn.addEventListener('click', () => {
  currentAngle = 0;
  isFlippedH = false;
  rotateAngleRange.value = 0;
  rotateAngleVal.innerText = '0°';
  renderCanvas();
});

// ক্রপ প্রি-সেট
function setCropMode(mode) {
  cropMode = mode;
  document.querySelectorAll('.crop-preset-btn').forEach(b => b.classList.remove('active'));
  cropActionRow.style.display = 'flex';
  cropHint.style.display = 'block';
  canvas.style.cursor = 'crosshair';

  cropBox = { x: canvas.width * 0.1, y: canvas.height * 0.1, w: canvas.width * 0.8, h: canvas.height * 0.8 };

  if (mode === 'passport') {
    const targetH = cropBox.w * 1.25;
    if (targetH <= canvas.height * 0.8) {
      cropBox.h = targetH;
    } else {
      cropBox.h = canvas.height * 0.8;
      cropBox.w = cropBox.h * 0.8;
    }
  } else if (mode === 'square') {
    const size = Math.min(cropBox.w, cropBox.h);
    cropBox.w = size;
    cropBox.h = size;
  }
  renderCanvas();
}

cropCustomBtn.addEventListener('click', () => { cropCustomBtn.classList.add('active'); setCropMode('custom'); });
cropPassportBtn.addEventListener('click', () => { cropPassportBtn.classList.add('active'); setCropMode('passport'); });
cropSquareBtn.addEventListener('click', () => { cropSquareBtn.classList.add('active'); setCropMode('square'); });

cancelCropBtn.addEventListener('click', () => {
  cropMode = null;
  document.querySelectorAll('.crop-preset-btn').forEach(b => b.classList.remove('active'));
  cropActionRow.style.display = 'none';
  cropHint.style.display = 'none';
  canvas.style.cursor = 'grab';
  cropBox = { x: 0, y: 0, w: 0, h: 0 };
  renderCanvas();
});

applyCropBtn.addEventListener('click', () => {
  if (Math.abs(cropBox.w) < 10 || Math.abs(cropBox.h) < 10) return alert('সঠিকভাবে ক্রপ এরিয়া নির্বাচন করুন!');

  const normX = cropBox.w < 0 ? cropBox.x + cropBox.w : cropBox.x;
  const normY = cropBox.h < 0 ? cropBox.y + cropBox.h : cropBox.y;
  const normW = Math.abs(cropBox.w);
  const normH = Math.abs(cropBox.h);

  const croppedCanvas = document.createElement('canvas');
  croppedCanvas.width = normW;
  croppedCanvas.height = normH;
  const cCtx = croppedCanvas.getContext('2d');

  cCtx.drawImage(canvas, normX, normY, normW, normH, 0, 0, normW, normH);

  const croppedImg = new Image();
  croppedImg.onload = () => {
    if (processedBgCanvas) {
      processedBgCanvas = croppedCanvas;
    } else {
      originalImage = croppedImg;
    }
    currentAngle = 0;
    isFlippedH = false;
    rotateAngleRange.value = 0;
    rotateAngleVal.innerText = '0°';

    // ক্রপ শেষে জুম রিসেট
    imgScale = 1.0;
    imgOffsetX = 0;
    imgOffsetY = 0;
    zoomRange.value = 100;
    zoomVal.innerText = '100%';

    cancelCropBtn.click();
    renderCanvas();
  };
  croppedImg.src = croppedCanvas.toDataURL('image/png');
});

// মাউস ও টাচ কন্ট্রোল (ড্র্যাগ ও ক্রপ মুভ)
canvas.addEventListener('mousedown', (e) => {
  const coords = getCanvasCoords(e);

  if (cropMode) {
    if (Math.abs(cropBox.w) > 10 && Math.abs(cropBox.h) > 10 && isInsideCropBox(coords.x, coords.y)) {
      isMovingCrop = true;
      cropDragStart.x = coords.x - cropBox.x;
      cropDragStart.y = coords.y - cropBox.y;
      canvas.style.cursor = 'move';
    } else {
      isDrawingCrop = true;
      cropBox.x = coords.x;
      cropBox.y = coords.y;
      cropBox.w = 0;
      cropBox.h = 0;
    }
    return;
  }

  if (isInsideWm(coords.x, coords.y)) {
    wmState.isDragging = true;
    wmState.dragStartX = coords.x - wmState.x;
    wmState.dragStartY = coords.y - wmState.y;
  }
});

window.addEventListener('mousemove', (e) => {
  const coords = getCanvasCoords(e);

  if (cropMode && !isDrawingCrop && !isMovingCrop) {
    if (Math.abs(cropBox.w) > 10 && isInsideCropBox(coords.x, coords.y)) {
      canvas.style.cursor = 'move';
    } else {
      canvas.style.cursor = 'crosshair';
    }
  }

  if (cropMode && isMovingCrop) {
    cropBox.x = coords.x - cropDragStart.x;
    cropBox.y = coords.y - cropDragStart.y;
    renderCanvas();
    return;
  }

  if (cropMode && isDrawingCrop) {
    let w = coords.x - cropBox.x;
    let h = coords.y - cropBox.y;

    if (cropMode === 'passport') {
      const sign = h < 0 ? -1 : 1;
      h = Math.abs(w) * 1.25 * sign;
    } else if (cropMode === 'square') {
      const sign = h < 0 ? -1 : 1;
      h = Math.abs(w) * sign;
    }

    cropBox.w = w;
    cropBox.h = h;
    renderCanvas();
    return;
  }

  if (wmState.isDragging) {
    wmState.x = coords.x - wmState.dragStartX;
    wmState.y = coords.y - wmState.dragStartY;
    renderCanvas();
  }
});

window.addEventListener('mouseup', () => {
  if (cropMode) {
    if (cropBox.w < 0) {
      cropBox.x += cropBox.w;
      cropBox.w = Math.abs(cropBox.w);
    }
    if (cropBox.h < 0) {
      cropBox.y += cropBox.h;
      cropBox.h = Math.abs(cropBox.h);
    }
    isDrawingCrop = false;
    isMovingCrop = false;
  }
  wmState.isDragging = false;
});

// মাউস কার্সরের পজিশনকে কেন্দ্র করে নিখুঁত জুম (Zoom toward Cursor)
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!originalImage) return;

  const coords = getCanvasCoords(e);

  // ক্যানভাসের কেন্দ্র সাপেক্ষে মাউসের বর্তমান দূরত্ব
  const mouseXFromCenter = coords.x - canvas.width / 2;
  const mouseYFromCenter = coords.y - canvas.height / 2;

  // মাউসের নিচে থাকা ছবির বাস্তব বিন্দুর হিসাব
  const currentImgPointX = (mouseXFromCenter - imgOffsetX) / imgScale;
  const currentImgPointY = (mouseYFromCenter - imgOffsetY) / imgScale;

  // জুম ফ্যাক্টর প্রয়োগ
  const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
  const newScale = Math.min(Math.max(0.2, imgScale * zoomFactor), 5.0);

  // কার্সরের বিন্দুটিকে স্থির রাখতে নতুন অফসেট রি-ক্যালকুলেশন
  imgOffsetX = mouseXFromCenter - (currentImgPointX * newScale);
  imgOffsetY = mouseYFromCenter - (currentImgPointY * newScale);
  imgScale = newScale;

  // স্লাইডার ভ্যালু সিঙ্ক
  if (zoomRange && zoomVal) {
    zoomRange.value = Math.round(imgScale * 100);
    zoomVal.innerText = `${zoomRange.value}%`;
  }

  renderCanvas();
}, { passive: false });

// ফিল্টারস ও জুম স্লাইডার্স
contrastRange.addEventListener('input', () => { contrastVal.innerText = `${contrastRange.value}%`; renderCanvas(); });
sharpnessRange.addEventListener('input', () => { sharpnessVal.innerText = `${sharpnessRange.value}%`; renderCanvas(); });

[redRange, greenRange, blueRange].forEach(slider => {
  slider.addEventListener('input', () => {
    redVal.innerText = redRange.value;
    greenVal.innerText = greenRange.value;
    blueVal.innerText = blueRange.value;
    renderCanvas();
  });
});

zoomRange.addEventListener('input', () => {
  imgScale = zoomRange.value / 100;
  zoomVal.innerText = `${zoomRange.value}%`;
  renderCanvas();
});

resetZoomBtn.addEventListener('click', () => {
  imgScale = 1.0;
  imgOffsetX = 0;
  imgOffsetY = 0;
  zoomRange.value = 100;
  zoomVal.innerText = '100%';
  renderCanvas();
});

// ওয়াটারমার্ক
wmOverlayInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        watermarkImage = img;
        const aspect = img.width / img.height;
        wmState.width = 180;
        wmState.height = 180 / aspect;
        wmState.x = 40;
        wmState.y = 40;
        renderCanvas();
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }
});

wmScaleRange.addEventListener('input', () => {
  wmState.scale = parseFloat(wmScaleRange.value);
  wmScaleVal.innerText = `${wmState.scale}x`;
  renderCanvas();
});

wmOpacityRange.addEventListener('input', () => {
  wmOpacityVal.innerText = `${Math.round(wmOpacityRange.value * 100)}%`;
  renderCanvas();
});

/* ==========================================================================
   ৮. প্রিন্ট ইঞ্জিন (A4 এ ৫টি ও 4R স্ট্যান্ডার্ড ৪/৮টি পাসপোর্ট সাইজ)
   ========================================================================== */

// A4 মোডাল প্রিভিউ
function renderA4PrintSheet() {
  const rows = parseInt(a4RowCountInput.value, 10) || 1;
  const total = rows * 5;
  totalPhotosCount.innerText = `(মোট ${total}টি ছবি)`;
  a4PrintSheet.innerHTML = '';

  const currentImgDataUrl = canvas.toDataURL('image/jpeg', 0.95);

  for (let r = 0; r < rows; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'a4-row-5';

    for (let c = 0; c < 5; c++) {
      const box = document.createElement('div');
      box.className = 'a4-photo-box';
      const img = document.createElement('img');
      img.src = currentImgDataUrl;
      box.appendChild(img);
      rowEl.appendChild(box);
    }
    a4PrintSheet.appendChild(rowEl);
  }
}

openA4ModalBtn.addEventListener('click', () => {
  if (!originalImage) return alert('দয়া করে প্রথমে ছবি আপলোড করুন!');
  a4PrintModal.style.display = 'flex';
  renderA4PrintSheet();
});

closeA4ModalBtn.addEventListener('click', () => { a4PrintModal.style.display = 'none'; });
a4RowCountInput.addEventListener('input', renderA4PrintSheet);

// ১. A4 সরাসরি প্রিন্ট
if (printNowBtn) {
  printNowBtn.addEventListener('click', () => {
    const rows = parseInt(a4RowCountInput.value, 10) || 1;
    const currentImgDataUrl = canvas.toDataURL('image/jpeg', 0.98);

    let photosHtml = '';
    for (let r = 0; r < rows; r++) {
      photosHtml += `<div class="p-row">`;
      for (let c = 0; c < 5; c++) {
        photosHtml += `
          <div class="p-box">
            <img src="${currentImgDataUrl}" alt="Passport Photo">
          </div>`;
      }
      photosHtml += `</div>`;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Print Passport Photos (A4)</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { background: #fff; margin: 0; padding: 0; font-family: sans-serif; }
          .sheet-container { width: 100%; display: flex; flex-direction: column; gap: 3.5mm; }
          .p-row { display: grid; grid-template-columns: repeat(5, 38mm); gap: 3mm; justify-content: start; }
          .p-box { width: 38mm; height: 48mm; border: 0.5px dashed #cbd5e1; overflow: hidden; background: #fff; }
          .p-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
        </style>
      </head>
      <body>
        <div class="sheet-container">${photosHtml}</div>
        <script>
          window.onload = function() {
            window.focus();
            window.print();
            window.onafterprint = function() { window.close(); };
          };
        <\/script>
      </body>
      </html>
    `);
    printWindow.document.close();
  });
}

// 4R প্রিভিউ রেন্ডারার
function render4RSheet(layout) {
  if (!sheet4RArea) return;
  sheet4RArea.innerHTML = '';
  const currentImgDataUrl = canvas.toDataURL('image/jpeg', 0.95);

  if (layout === 'single') {
    sheet4RArea.style.display = 'flex';
    sheet4RArea.style.flexDirection = 'column';
    sheet4RArea.style.alignItems = 'center';
    sheet4RArea.style.justifyContent = 'center';
    sheet4RArea.innerHTML = `
      <div style="width: 152mm; height: 102mm; border: 1px dashed #cbd5e1; overflow: hidden; display: flex; align-items: center; justify-content: center;">
        <img src="${currentImgDataUrl}" style="width: 100%; height: 100%; object-fit: cover;">
      </div>`;
  } else if (layout === 'double') {
    sheet4RArea.style.display = 'flex';
    sheet4RArea.style.flexDirection = 'column';
    sheet4RArea.style.gap = '8mm';
    sheet4RArea.style.alignItems = 'center';
    sheet4RArea.innerHTML = `
      <div style="width: 152mm; height: 102mm; border: 1px dashed #cbd5e1; overflow: hidden;">
        <img src="${currentImgDataUrl}" style="width: 100%; height: 100%; object-fit: cover;">
      </div>
      <div style="width: 152mm; height: 102mm; border: 1px dashed #cbd5e1; overflow: hidden;">
        <img src="${currentImgDataUrl}" style="width: 100%; height: 100%; object-fit: cover;">
      </div>`;
  } else if (layout === 'passport') {
    sheet4RArea.style.display = 'flex';
    sheet4RArea.style.alignItems = 'center';
    sheet4RArea.style.justifyContent = 'center';
    sheet4RArea.innerHTML = `
      <div style="width: 152mm; height: 102mm; border: 1px dashed #cbd5e1; display: grid; grid-template-columns: repeat(2, 40mm); grid-template-rows: repeat(2, 50mm); gap: 2mm 10mm; justify-content: center; align-content: center; background: #fff;">
        <div style="width: 40mm; height: 50mm; border: 0.5px dashed #94a3b8; overflow: hidden;"><img src="${currentImgDataUrl}" style="width:100%; height:100%; object-fit:cover;"></div>
        <div style="width: 40mm; height: 50mm; border: 0.5px dashed #94a3b8; overflow: hidden;"><img src="${currentImgDataUrl}" style="width:100%; height:100%; object-fit:cover;"></div>
        <div style="width: 40mm; height: 50mm; border: 0.5px dashed #94a3b8; overflow: hidden;"><img src="${currentImgDataUrl}" style="width:100%; height:100%; object-fit:cover;"></div>
        <div style="width: 40mm; height: 50mm; border: 0.5px dashed #94a3b8; overflow: hidden;"><img src="${currentImgDataUrl}" style="width:100%; height:100%; object-fit:cover;"></div>
      </div>`;
  }
}

// 4R মোডাল ইভেন্টস
if (open4RModalBtn) {
  open4RModalBtn.addEventListener('click', () => {
    if (!originalImage) return alert('দয়া করে প্রথমে ছবি আপলোড করুন!');
    print4RModal.style.display = 'flex';
    render4RSheet(photoLayoutSelect.value);
  });
}

if (close4RModalBtn) {
  close4RModalBtn.addEventListener('click', () => { print4RModal.style.display = 'none'; });
}

if (photoLayoutSelect) {
  photoLayoutSelect.addEventListener('change', (e) => {
    render4RSheet(e.target.value);
  });
}

// 4R প্রিন্ট ইঞ্জিন (A4 পেপারে নিখুঁত ফিট ও কোনো পেজ-ব্রেক ছাড়া)
if (print4RNowBtn) {
  print4RNowBtn.addEventListener('click', () => {
    const layout = photoLayoutSelect.value;
    const currentImgDataUrl = canvas.toDataURL('image/jpeg', 0.98);

    let contentHtml = '';
    let pageCss = '@page { size: A4 portrait; margin: 10mm; }';

    if (layout === 'single') {
      contentHtml = `
        <div class="print-card-4r">
          <img src="${currentImgDataUrl}">
        </div>`;
    } else if (layout === 'double') {
      contentHtml = `
        <div class="print-card-4r">
          <img src="${currentImgDataUrl}">
        </div>
        <div class="print-card-4r" style="margin-top: 10mm;">
          <img src="${currentImgDataUrl}">
        </div>`;
    } else if (layout === 'passport') {
      contentHtml = `
        <div class="print-card-4r passport-grid">
          <div class="p-box"><img src="${currentImgDataUrl}"></div>
          <div class="p-box"><img src="${currentImgDataUrl}"></div>
          <div class="p-box"><img src="${currentImgDataUrl}"></div>
          <div class="p-box"><img src="${currentImgDataUrl}"></div>
        </div>`;
    }

    const printWindow = window.open('', '_blank', 'width=850,height=750');
    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Print 4R Photos</title>
        <style>
          ${pageCss}
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            background: #fff;
            margin: 0;
            padding: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
          }
          .print-card-4r {
            width: 152mm;
            height: 102mm;
            border: 0.5px dashed #64748b;
            overflow: hidden;
            background: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .print-card-4r img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }
          .passport-grid {
            display: grid;
            grid-template-columns: repeat(2, 40mm);
            grid-template-rows: repeat(2, 50mm);
            gap: 2mm 10mm;
            align-content: center;
            justify-content: center;
          }
          .p-box {
            width: 40mm;
            height: 50mm;
            border: 0.5px dashed #94a3b8;
            overflow: hidden;
          }
          .p-box img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }
        </style>
      </head>
      <body>
        ${contentHtml}
        <script>
          window.onload = function() {
            window.focus();
            window.print();
            window.onafterprint = function() { window.close(); };
          };
        <\/script>
      </body>
      </html>
    `);
    printWindow.document.close();
  });
}
/* ==========================================================================
   লাইভ ক্যামেরা ফাংশনালিটি
   ========================================================================== */

// ক্যামেরা স্ট্রিম চালু করা
async function startCamera() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: false
    });
    cameraVideo.srcObject = cameraStream;
    cameraModal.style.display = 'flex';
  } catch (err) {
    alert('ক্যামেরা চালু করা সম্ভব হয়নি। দয়া করে ব্রাউজারের ক্যামেরা পারমিশন চেক করুন।');
  }
}

// ক্যামেরা স্ট্রিম বন্ধ করা
function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
  cameraModal.style.display = 'none';
}

if (openCameraBtn) {
  openCameraBtn.addEventListener('click', startCamera);
}

if (closeCameraModalBtn) {
  closeCameraModalBtn.addEventListener('click', stopCamera);
}

// ছবি ক্যাপচার করে সরাসরি ক্যানভাস ও AI প্রসেসিংয়ের জন্য লোড করা
if (capturePhotoBtn) {
  capturePhotoBtn.addEventListener('click', () => {
    if (!cameraVideo.videoWidth) return;

    // টেম্পোরারি ক্যানভাসে ফ্রেম ড্র করা (সেলফি মিরর ইফেক্ট ঠিক রেখে)
    const tempCapCanvas = document.createElement('canvas');
    tempCapCanvas.width = cameraVideo.videoWidth;
    tempCapCanvas.height = cameraVideo.videoHeight;
    const tCtx = tempCapCanvas.getContext('2d');

    tCtx.translate(tempCapCanvas.width, 0);
    tCtx.scale(-1, 1);
    tCtx.drawImage(cameraVideo, 0, 0, tempCapCanvas.width, tempCapCanvas.height);

    // ব্লব তৈরি করে currentBlob-এ সেট করা যাতে AI Background Remover কাজ করতে পারে
    tempCapCanvas.toBlob((blob) => {
      currentBlob = blob;

      const img = new Image();
      img.onload = () => {
        originalImage = img;
        processedBgCanvas = null;
        restoreBgBtn.style.display = 'none';
        bgOptionsToolbar.style.display = 'none';
        activeBgType = 'transparent';
        activeBgValue = '';
        removeBgBtn.disabled = false;
        removeBgBtn.innerHTML = '✂️ ব্যাকগ্রাউন্ড রিমুভ';
        progressBox.style.display = 'none';
        
        resetRotateBtn.click();
        resetZoomBtn.click();
        renderCanvas();

        // ক্যামেরা বন্ধ ও মোডাল হাইড
        stopCamera();
      };
      img.src = URL.createObjectURL(blob);
    }, 'image/jpeg', 0.95);
  });
}
// সাধারণ PNG ডাউনলোড বাটন
downloadEditedBtn.addEventListener('click', () => {
  if (!canvas.width) return;
  const link = document.createElement('a');
  link.download = `edited_studio_${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});
const { createApp, ref, reactive, onMounted, watch } = Vue;

createApp({
  setup() {
    const currentTab = ref('text');
    const canvasRef = ref(null);
    
    // ৩টি শিরোনাম অ্যাকর্ডিয়ন ড্রপডাউন স্টেট (ডিফল্ট: উন্মুক্ত)
    const isHeadlinesOpen = ref(true);

    // বাংলা তারিখ ইউটিলিটি
    const getBengaliFormattedDate = () => {
      const months = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
      const toBn = n => n.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
      const now = new Date();
      return `${toBn(now.getDate())} ${months[now.getMonth()]} ${toBn(now.getFullYear())}`;
    };

    // সেন্ট্রাল রিয়্যাক্টিভ স্টেট
    const card = reactive({
      ratio: '1:1',
      overlay: {
        position: 'bottom',
        type: 'gradient',
        color: '#4a0000',
        height: 0.55,
        opacity: 0.95 // ডিফল্ট অপাসিটি / ঘনত্ব (০.২ থেকে ১.০)
      },
      mainImage: {
        instance: null,
        zoom: 1.0,
        offsetX: 0,
        offsetY: 0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0
      },
      logo: {
        instance: null,
        x: 0,
        y: 0,
        width: 220,
        height: 80,
        scale: 1.2,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0
      },
      floatingImage: {
        show: false,
        instance: null,
        x: 60,
        y: 60,
        width: 160,
        height: 160,
        scale: 1.0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0
      },
      watermark: {
        instance: null,
        x: 0,
        y: 0,
        width: 260,
        height: 260,
        scale: 1.0,
        opacity: 0.25,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0
      },
      ad: {
        show: false,
        mode: 'text',
        text: '📢 বিজ্ঞাপন: আপনার ব্যবসার প্রচারে আমাদের সাথে যোগাযোগ করুন',
        textColor: '#ffffff',
        bgColor: '#b91c1c',
        height: 48,
        instance: null
      },
      sticker: {
        show: false,
        type: '🔴 ব্রেকিং নিউজ',
        customText: '',
        color: '#dc2626',
        scale: 1.0,
        x: 60,
        y: 60,
        width: 180,
        height: 42,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        customPositioned: false
      },
      date: {
        show: true,
        text: getBengaliFormattedDate(),
        fontSize: 24,
        x: 0,
        y: 0,
        width: 180,
        height: 25,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        customPositioned: false
      },
      badge: {
        show: true,
        text: 'বিস্তারিত কমেন্টে...',
        fontSize: 22,
        x: 50,
        y: 0,
        width: 160,
        height: 25,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        customPositioned: false
      },
      lines: [
        {
          text: 'এখানে সংক্ষিপ্ত শিরোনাম ১ম লাইন',
          fontSize: 52,
          spacing: 0,
          color: '#ffffff',
          font: "'Kalpurush', sans-serif",
          isBold: true,
          x: 540,
          y: 860,
          width: 0,
          height: 52,
          isDragging: false,
          dragStartX: 0,
          dragStartY: 0,
          customPositioned: false
        },
        {
          text: 'এখানে সংক্ষিপ্ত শিরোনাম ২য় লাইন',
          fontSize: 58,
          spacing: 0.5,
          color: '#fde047',
          font: "'Hind Siliguri', sans-serif",
          isBold: true,
          x: 540,
          y: 935,
          width: 0,
          height: 58,
          isDragging: false,
          dragStartX: 0,
          dragStartY: 0,
          customPositioned: false
        },
        {
          text: 'এখানে সংক্ষিপ্ত শিরোনাম ৩য় লাইন',
          fontSize: 52,
          spacing: 0,
          color: '#ffffff',
          font: "'Kalpurush', sans-serif",
          isBold: true,
          x: 540,
          y: 1010,
          width: 0,
          height: 52,
          isDragging: false,
          dragStartX: 0,
          dragStartY: 0,
          customPositioned: false
        }
      ]
    });

    const RESOLUTIONS = {
      '1:1': { width: 1080, height: 1080 },
      '16:9': { width: 1280, height: 720 },
      '9:16': { width: 1080, height: 1920 }
    };

    // উপাদানের প্রাথমিক ও ডিফল্ট অবস্থান গণনা
    const calculateDefaultPositions = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const isTop = card.overlay.position === 'top';
      const overlayH = ch * card.overlay.height;

      // লোগো
      card.logo.x = cw - (card.logo.width * card.logo.scale) - 50;
      card.logo.y = isTop ? 40 : ch * 0.62;

      // ওয়াটারমার্ক
      card.watermark.x = (cw - (card.watermark.width * card.watermark.scale)) / 2;
      card.watermark.y = (ch - (card.watermark.height * card.watermark.scale)) * (isTop ? 0.65 : 0.35);

      // স্টিকার
      if (!card.sticker.customPositioned) {
        card.sticker.x = cw * 0.05;
        card.sticker.y = isTop ? overlayH - 55 : ch - overlayH + 20;
      }

      // তারিখ
      if (!card.date.customPositioned) {
        card.date.x = cw - (cw * 0.05);
        card.date.y = isTop ? 50 : ch - (ch * 0.035);
      }

      // ফুটনোট
      if (!card.badge.customPositioned) {
        card.badge.x = cw * 0.05;
        card.badge.y = isTop ? overlayH + 35 : ch - overlayH - 15;
      }

      // ৩টি শিরোনামের ডিফল্ট পজিশন
      const s1 = card.lines[0].fontSize;
      const s2 = card.lines[1].fontSize;
      const s3 = card.lines[2].fontSize;
      const gap = 20;

      if (isTop) {
        let startY = 80;
        if (!card.lines[0].customPositioned) { card.lines[0].x = cw / 2; card.lines[0].y = startY + s1; }
        if (!card.lines[1].customPositioned) { card.lines[1].x = cw / 2; card.lines[1].y = startY + s1 + gap + s2; }
        if (!card.lines[2].customPositioned) { card.lines[2].x = cw / 2; card.lines[2].y = startY + s1 + gap + s2 + gap + s3; }
      } else {
        const bottomPadding = 60;
        const totalH = s1 + s2 + s3 + (gap * 2);
        let startY = ch - bottomPadding - totalH;

        if (!card.lines[0].customPositioned) { card.lines[0].x = cw / 2; card.lines[0].y = startY + s1; }
        if (!card.lines[1].customPositioned) { card.lines[1].x = cw / 2; card.lines[1].y = startY + s1 + gap + s2; }
        if (!card.lines[2].customPositioned) { card.lines[2].x = cw / 2; card.lines[2].y = startY + s1 + gap + s2 + gap + s3; }
      }
    };

    const setCanvasResolution = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const res = RESOLUTIONS[card.ratio] || { width: 1080, height: 1080 };
      canvas.width = res.width;
      canvas.height = res.height;
      calculateDefaultPositions();
      renderCanvas();
    };

    const resetPositions = () => {
      card.date.customPositioned = false;
      card.badge.customPositioned = false;
      card.sticker.customPositioned = false;
      card.lines.forEach(line => line.customPositioned = false);
      calculateDefaultPositions();
      renderCanvas();
    };

    const handleOverlayPositionChange = () => {
      resetPositions();
    };

    const resetMainImageTransform = () => {
      card.mainImage.zoom = 1.0;
      card.mainImage.offsetX = 0;
      card.mainImage.offsetY = 0;
      renderCanvas();
    };

    // কোর ক্যানভাস রেন্ডারিং ইঞ্জিন
    const renderCanvas = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const cw = canvas.width;
      const ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      // [১] মূল ব্যাকগ্রাউন্ড ছবি
      if (card.mainImage.instance) {
        ctx.save();
        const img = card.mainImage.instance;
        const imgRatio = img.width / img.height;
        const canvasRatio = cw / ch;
        let baseW, baseH;

        if (imgRatio > canvasRatio) {
          baseH = ch;
          baseW = ch * imgRatio;
        } else {
          baseW = cw;
          baseH = cw / imgRatio;
        }

        const renderW = baseW * card.mainImage.zoom;
        const renderH = baseH * card.mainImage.zoom;
        const drawX = (cw - renderW) / 2 + card.mainImage.offsetX;
        const drawY = (ch - renderH) / 2 + card.mainImage.offsetY;

        ctx.drawImage(img, drawX, drawY, renderW, renderH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, cw, ch);
      }

      // [২] ওয়াটারমার্ক
      if (card.watermark.instance) {
        ctx.save();
        ctx.globalAlpha = card.watermark.opacity;
        ctx.drawImage(
          card.watermark.instance,
          card.watermark.x,
          card.watermark.y,
          card.watermark.width * card.watermark.scale,
          card.watermark.height * card.watermark.scale
        );
        ctx.restore();
      }

      // [৩] ওভারলে
      const isTop = card.overlay.position === 'top';
      const overlayH = ch * card.overlay.height;
      const pickedHex = card.overlay.color || '#4a0000';
      const r = parseInt(pickedHex.slice(1, 3), 16) || 0;
      const g = parseInt(pickedHex.slice(3, 5), 16) || 0;
      const b = parseInt(pickedHex.slice(5, 7), 16) || 0;
      const overlayY = isTop ? 0 : ch - overlayH;

      const alpha = card.overlay.opacity !== undefined ? card.overlay.opacity : 0.95;

      if (card.overlay.type === 'solid') {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.fillRect(0, overlayY, cw, overlayH);
      } else {
        let grad;
        if (isTop) {
          grad = ctx.createLinearGradient(0, 0, 0, overlayH);
          grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
          grad.addColorStop(0.30, `rgba(${Math.round(r * 0.5)}, ${Math.round(g * 0.5)}, ${Math.round(b * 0.5)}, ${1.0 * alpha})`);
          grad.addColorStop(0.60, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
          grad.addColorStop(0.85, `rgba(${r}, ${g}, ${b}, ${0.55 * alpha})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          grad = ctx.createLinearGradient(0, ch - overlayH, 0, ch);
          grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
          grad.addColorStop(0.15, `rgba(${r}, ${g}, ${b}, ${0.55 * alpha})`);
          grad.addColorStop(0.40, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
          grad.addColorStop(0.70, `rgba(${Math.round(r * 0.5)}, ${Math.round(g * 0.5)}, ${Math.round(b * 0.5)}, ${1.0 * alpha})`);
          grad.addColorStop(1, `rgba(0, 0, 0, ${alpha})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, overlayY, cw, overlayH);
      }

      // [৪] চ্যানেল লোগো
      if (card.logo.instance) {
        ctx.drawImage(
          card.logo.instance,
          card.logo.x,
          card.logo.y,
          card.logo.width * card.logo.scale,
          card.logo.height * card.logo.scale
        );
      }

      // [৪.১] অতিরিক্ত ভাসমান স্বাধীন ছবি (ইনসেট ফটো)
      if (card.floatingImage.show && card.floatingImage.instance) {
        ctx.save();
        const fw = card.floatingImage.width * card.floatingImage.scale;
        const fh = card.floatingImage.height * card.floatingImage.scale;
        
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;

        ctx.drawImage(
          card.floatingImage.instance,
          card.floatingImage.x,
          card.floatingImage.y,
          fw,
          fh
        );
        ctx.restore();
      }

      // [৫] নিউজ স্টিকার
      if (card.sticker.show) {
        ctx.save();
        const text = card.sticker.type === 'custom' 
          ? (card.sticker.customText.trim() || 'ব্রেকিং') 
          : card.sticker.type;

        const baseFontSize = 22 * card.sticker.scale;
        ctx.font = `bold ${baseFontSize}px 'Kalpurush', sans-serif`;
        const metrics = ctx.measureText(text);
        const padX = 20 * card.sticker.scale;
        const padY = 10 * card.sticker.scale;
        const badgeW = metrics.width + (padX * 2);
        const badgeH = baseFontSize + (padY * 2);

        card.sticker.width = badgeW;
        card.sticker.height = badgeH;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;

        ctx.fillStyle = card.sticker.color;
        const rad = 6 * card.sticker.scale;
        ctx.beginPath();
        ctx.roundRect(card.sticker.x, card.sticker.y, badgeW, badgeH, rad);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, card.sticker.x + padX, card.sticker.y + (badgeH / 2));
        ctx.restore();
      }

      // [৬] ৩টি শিরোনাম ড্র (ডাইনামিক বোল্ড ও ফন্ট ফ্যামিলিসহ)
      card.lines.forEach(line => {
        if (!line.text) return;
        ctx.save();
        const clampedFontSize = Math.min(line.fontSize, Math.round(cw * 0.09));
        
        const weight = line.isBold ? 'bold' : 'normal';
        ctx.font = `${weight} ${clampedFontSize}px ${line.font}`;
        
        ctx.letterSpacing = `${line.spacing}px`;
        ctx.textAlign = 'center';
        ctx.fillStyle = line.color;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;

        const metrics = ctx.measureText(line.text);
        line.width = Math.min(metrics.width, cw * 0.9);
        line.height = clampedFontSize;

        ctx.fillText(line.text, line.x, line.y, cw * 0.9);
        ctx.restore();
      });

      // [৭] ফুটনোট
      if (card.badge.show && card.badge.text.trim().length > 0) {
        ctx.save();
        ctx.font = `bold ${card.badge.fontSize}px 'Kalpurush', sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fffefb';

        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;

        const badgeLines = card.badge.text.split('\n');
        const badgeLineGap = 6;

        let maxWidth = 0;
        badgeLines.forEach(line => {
          const m = ctx.measureText(line);
          if (m.width > maxWidth) maxWidth = m.width;
        });

        card.badge.width = maxWidth;
        card.badge.height = (card.badge.fontSize * badgeLines.length) + (badgeLineGap * (badgeLines.length - 1));

        let drawY = card.badge.y;
        badgeLines.forEach(line => {
          ctx.fillText(line, card.badge.x, drawY);
          drawY += (card.badge.fontSize + badgeLineGap);
        });
        ctx.restore();
      }

      // [৮] তারিখ
      if (card.date.show && card.date.text.trim().length > 0) {
        ctx.save();
        ctx.font = `500 ${card.date.fontSize}px 'Kalpurush', sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';

        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;

        const metrics = ctx.measureText(card.date.text);
        card.date.width = metrics.width;
        card.date.height = card.date.fontSize;

        ctx.fillText(card.date.text, card.date.x, card.date.y);
        ctx.restore();
      }

      // [৯] বটম বিজ্ঞাপন ব্যানার (Ad Banner Strip)
      if (card.ad.show) {
        ctx.save();
        const adH = card.ad.height;
        const adY = ch - adH;

        if (card.ad.mode === 'image' && card.ad.instance) {
          ctx.drawImage(card.ad.instance, 0, adY, cw, adH);
        } else {
          ctx.fillStyle = card.ad.bgColor;
          ctx.fillRect(0, adY, cw, adH);

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, adY);
          ctx.lineTo(cw, adY);
          ctx.stroke();

          ctx.fillStyle = card.ad.textColor;
          const fontSize = Math.min(Math.round(adH * 0.45), 24);
          ctx.font = `bold ${fontSize}px 'Kalpurush', sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(card.ad.text, cw / 2, adY + (adH / 2));
        }
        ctx.restore();
      }
    };

    // রিয়্যাক্টিভ ওয়াচার
    watch(card, () => renderCanvas(), { deep: true });

    // ক্যানভাস টাচ/মাউস ড্র্যাগ লজিক
    const getCanvasCoordinates = (e) => {
      const canvas = canvasRef.value;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    };

    const startDrag = (e) => {
      const coords = getCanvasCoordinates(e);

      // ১. ভাসমান ছবি
      if (card.floatingImage.show && card.floatingImage.instance) {
        const fw = card.floatingImage.width * card.floatingImage.scale;
        const fh = card.floatingImage.height * card.floatingImage.scale;
        if (coords.x >= card.floatingImage.x && coords.x <= card.floatingImage.x + fw &&
            coords.y >= card.floatingImage.y && coords.y <= card.floatingImage.y + fh) {
          card.floatingImage.isDragging = true;
          card.floatingImage.dragStartX = coords.x - card.floatingImage.x;
          card.floatingImage.dragStartY = coords.y - card.floatingImage.y;
          return;
        }
      }

      // ২. স্টিকার
      if (card.sticker.show && coords.x >= card.sticker.x && coords.x <= card.sticker.x + card.sticker.width &&
          coords.y >= card.sticker.y && coords.y <= card.sticker.y + card.sticker.height) {
        card.sticker.isDragging = true;
        card.sticker.customPositioned = true;
        card.sticker.dragStartX = coords.x - card.sticker.x;
        card.sticker.dragStartY = coords.y - card.sticker.y;
        return;
      }

      // ৩. ৩টি শিরোনাম
      for (let i = 0; i < card.lines.length; i++) {
        const line = card.lines[i];
        const halfW = line.width / 2;
        if (coords.x >= line.x - halfW - 15 && coords.x <= line.x + halfW + 15 &&
            coords.y >= line.y - line.height - 10 && coords.y <= line.y + 10) {
          line.isDragging = true;
          line.customPositioned = true;
          line.dragStartX = coords.x - line.x;
          line.dragStartY = coords.y - line.y;
          return;
        }
      }

      // ৪. ফুটনোট
      if (card.badge.show && coords.x >= card.badge.x - 10 && coords.x <= card.badge.x + card.badge.width + 10 &&
          coords.y >= card.badge.y - 25 && coords.y <= card.badge.y + card.badge.height + 10) {
        card.badge.isDragging = true;
        card.badge.customPositioned = true;
        card.badge.dragStartX = coords.x - card.badge.x;
        card.badge.dragStartY = coords.y - card.badge.y;
        return;
      }

      // ৫. তারিখ
      if (card.date.show && coords.x >= card.date.x - card.date.width - 20 && coords.x <= card.date.x + 20 &&
          coords.y >= card.date.y - card.date.height - 15 && coords.y <= card.date.y + 15) {
        card.date.isDragging = true;
        card.date.customPositioned = true;
        card.date.dragStartX = coords.x - card.date.x;
        card.date.dragStartY = coords.y - card.date.y;
        return;
      }

      // ৬. লোগো
      if (card.logo.instance) {
        const w = card.logo.width * card.logo.scale;
        const h = card.logo.height * card.logo.scale;
        if (coords.x >= card.logo.x - 15 && coords.x <= card.logo.x + w + 15 &&
            coords.y >= card.logo.y - 15 && coords.y <= card.logo.y + h + 15) {
          card.logo.isDragging = true;
          card.logo.dragStartX = coords.x - card.logo.x;
          card.logo.dragStartY = coords.y - card.logo.y;
          return;
        }
      }

      // ৭. ওয়াটারমার্ক
      if (card.watermark.instance) {
        const w = card.watermark.width * card.watermark.scale;
        const h = card.watermark.height * card.watermark.scale;
        if (coords.x >= card.watermark.x && coords.x <= card.watermark.x + w &&
            coords.y >= card.watermark.y && coords.y <= card.watermark.y + h) {
          card.watermark.isDragging = true;
          card.watermark.dragStartX = coords.x - card.watermark.x;
          card.watermark.dragStartY = coords.y - card.watermark.y;
          return;
        }
      }

      // ৮. মূল ব্যাকগ্রাউন্ড ছবি
      if (card.mainImage.instance) {
        card.mainImage.isDragging = true;
        card.mainImage.dragStartX = coords.x - card.mainImage.offsetX;
        card.mainImage.dragStartY = coords.y - card.mainImage.offsetY;
      }
    };

    const moveDrag = (e) => {
      const isAnyDragging = card.badge.isDragging || card.date.isDragging || 
                            card.logo.isDragging || card.watermark.isDragging || 
                            card.sticker.isDragging || card.mainImage.isDragging ||
                            card.floatingImage.isDragging ||
                            card.lines.some(l => l.isDragging);
      if (!isAnyDragging) return;

      if (e.cancelable) e.preventDefault();
      const coords = getCanvasCoordinates(e);

      if (card.floatingImage.isDragging) {
        card.floatingImage.x = coords.x - card.floatingImage.dragStartX;
        card.floatingImage.y = coords.y - card.floatingImage.dragStartY;
      } else if (card.sticker.isDragging) {
        card.sticker.x = coords.x - card.sticker.dragStartX;
        card.sticker.y = coords.y - card.sticker.dragStartY;
      } else if (card.mainImage.isDragging) {
        card.mainImage.offsetX = coords.x - card.mainImage.dragStartX;
        card.mainImage.offsetY = coords.y - card.mainImage.dragStartY;
      } else if (card.badge.isDragging) {
        card.badge.x = coords.x - card.badge.dragStartX;
        card.badge.y = coords.y - card.badge.dragStartY;
      } else if (card.date.isDragging) {
        card.date.x = coords.x - card.date.dragStartX;
        card.date.y = coords.y - card.date.dragStartY;
      } else if (card.logo.isDragging) {
        card.logo.x = coords.x - card.logo.dragStartX;
        card.logo.y = coords.y - card.logo.dragStartY;
      } else if (card.watermark.isDragging) {
        card.watermark.x = coords.x - card.watermark.dragStartX;
        card.watermark.y = coords.y - card.watermark.dragStartY;
      } else {
        card.lines.forEach(line => {
          if (line.isDragging) {
            line.x = coords.x - line.dragStartX;
            line.y = coords.y - line.dragStartY;
          }
        });
      }
      renderCanvas();
    };

    const stopDrag = () => {
      card.mainImage.isDragging = false;
      card.lines.forEach(l => l.isDragging = false);
      card.sticker.isDragging = false;
      card.badge.isDragging = false;
      card.logo.isDragging = false;
      card.floatingImage.isDragging = false;
      card.date.isDragging = false;
      card.watermark.isDragging = false;
    };

    const handleWheelZoom = (e) => {
      if (!card.mainImage.instance) return;
      e.preventDefault();
      const zoomDelta = e.deltaY < 0 ? 0.05 : -0.05;
      card.mainImage.zoom = Math.min(Math.max(1.0, card.mainImage.zoom + zoomDelta), 3.0);
    };

    // ফাইল আপলোড হ্যান্ডলার
    const handleFileUpload = (e, type) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          if (type === 'main') {
            card.mainImage.instance = img;
            card.mainImage.offsetX = 0;
            card.mainImage.offsetY = 0;
          } else if (type === 'logo') {
            card.logo.instance = img;
            const aspect = img.width / img.height;
            card.logo.height = 60;
            card.logo.width = 60 * aspect;
          } else if (type === 'watermark') {
            card.watermark.instance = img;
            const aspect = img.width / img.height;
            card.watermark.width = 280;
            card.watermark.height = 280 / aspect;
          } else if (type === 'floating') {
            card.floatingImage.instance = img;
            const aspect = img.width / img.height;
            card.floatingImage.width = 160;
            card.floatingImage.height = 160 / aspect;
            card.floatingImage.show = true;
          } else if (type === 'ad') {
            card.ad.instance = img;
          }
          renderCanvas();
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    };

    // কার্ড ডাউনলোড
    const downloadCard = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = `news_photocard_${Date.now()}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 1.0);
      link.click();
    };

    onMounted(() => {
      setCanvasResolution();

      window.addEventListener('mousemove', moveDrag);
      window.addEventListener('mouseup', stopDrag);
      window.addEventListener('touchmove', moveDrag, { passive: false });
      window.addEventListener('touchend', stopDrag);

      if (document.fonts) {
        document.fonts.ready.then(() => renderCanvas());
      }
    });

    return {
      currentTab,
      canvasRef,
      isHeadlinesOpen,
      card,
      setCanvasResolution,
      resetPositions,
      handleOverlayPositionChange,
      resetMainImageTransform,
      startDrag,
      handleWheelZoom,
      handleFileUpload,
      downloadCard
    };
  }
}).mount('#app');
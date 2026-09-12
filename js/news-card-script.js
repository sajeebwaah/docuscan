const { createApp, ref, reactive, computed, onMounted, watch } = Vue;

createApp({
  setup() {
    const activeTab = ref(null);

    const toggleTab = (tabName) => {
      activeTab.value = (activeTab.value === tabName) ? null : tabName;
    };

    // --- Supabase ও লাইসেন্সিং ---
    const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
    const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
    
    let _supabase = null;
    try {
      if (window.supabase) {
        _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      }
    } catch (e) {
      console.error("Supabase init error:", e);
    }

    const isLicensed = ref(false);
    const licenseInputKey = ref('');
    const isVerifying = ref(false);
    const licenseMsg = ref('');
    const licenseMsgColor = ref('#ef4444');

    const validateLicense = async () => {
      const key = licenseInputKey.value.trim();
      if (!key) {
        licenseMsg.value = 'লাইসেন্স কী লিখুন!';
        licenseMsgColor.value = '#ef4444';
        return;
      }
      if (!_supabase) {
        licenseMsg.value = 'সার্ভার সংযোগ করা যায়নি!';
        licenseMsgColor.value = '#ef4444';
        return;
      }

      isVerifying.value = true;
      licenseMsg.value = 'যাচাই করা হচ্ছে...';
      licenseMsgColor.value = '#38bdf8';

      try {
        const { data, error } = await _supabase
          .from('licenses')
          .select('*')
          .eq('license_key', key)
          .eq('is_active', true)
          .single();

        if (error || !data || (data.expires_at && new Date(data.expires_at) < new Date())) {
          licenseMsg.value = 'অবৈধ বা মেয়াদোত্তীর্ণ লাইসেন্স!';
          licenseMsgColor.value = '#ef4444';
          isVerifying.value = false;
          return;
        }

        localStorage.setItem('docu_news_license', key);
        isLicensed.value = true;
      } catch (err) {
        licenseMsg.value = 'যাচাই করতে সমস্যা হয়েছে!';
        licenseMsgColor.value = '#ef4444';
      } finally {
        isVerifying.value = false;
      }
    };

    const checkSavedLicense = async () => {
      const saved = localStorage.getItem('docu_news_license');
      if (!saved) { isLicensed.value = false; return; }
      isLicensed.value = true;
    };

    const logoutLicense = () => {
      if (confirm('আপনি কি লাইসেন্স কী রিমুভ করতে চান?')) {
        localStorage.removeItem('docu_news_license');
        location.reload();
      }
    };

    const canvasRef = ref(null);
    const selectedTextIndex = ref(null);
    const selectedImageIndex = ref(null);
    const selectedSpecialItem = ref(null);
    const showShadowPanel = ref(0);

    const selectedCustomLayer = computed(() => {
      if (selectedImageIndex.value !== null && card.customLayers[selectedImageIndex.value]) {
        return card.customLayers[selectedImageIndex.value];
      }
      return null;
    });

    const selectedText = computed(() => {
      if (selectedTextIndex.value !== null && card.lines[selectedTextIndex.value]) {
        return card.lines[selectedTextIndex.value];
      }
      return null;
    });

    const onCanvasViewportClick = () => {
      activeTab.value = null;
      deselectAll();
    };

    const deselectAll = () => {
      selectedTextIndex.value = null;
      selectedImageIndex.value = null;
      selectedSpecialItem.value = null;
      showShadowPanel.value = 0;
      renderCanvas();
    };

    const selectText = (idx) => {
      selectedTextIndex.value = idx;
      selectedImageIndex.value = null;
      selectedSpecialItem.value = null;
      showShadowPanel.value = 0;
      renderCanvas();
    };

    const selectCustomImage = (idx) => {
      selectedImageIndex.value = idx;
      selectedTextIndex.value = null;
      selectedSpecialItem.value = null;
      showShadowPanel.value = card.customLayers[idx].shadow1.enable ? 1 : 0;
      renderCanvas();
    };

    const toggleShadowPanel = (num) => {
      if (showShadowPanel.value === num) {
        showShadowPanel.value = 0;
      } else {
        showShadowPanel.value = num;
        if (selectedCustomLayer.value) {
          if (num === 1) selectedCustomLayer.value.shadow1.enable = true;
          if (num === 2) selectedCustomLayer.value.shadow2.enable = true;
        }
      }
      renderCanvas();
    };

    const stepFontSize = (amount) => {
      if (selectedText.value) {
        selectedText.value.fontSize = Math.max(14, Math.min(140, selectedText.value.fontSize + amount));
      }
    };

    const snapTextPosition = (pos) => {
      if (!selectedText.value || !canvasRef.value) return;
      const cw = canvasRef.value.width;
      const pad = 60;
      const halfW = selectedText.value.width / 2;

      if (pos === 'left') {
        selectedText.value.x = halfW + pad;
      } else if (pos === 'center') {
        selectedText.value.x = cw / 2;
      } else if (pos === 'right') {
        selectedText.value.x = cw - halfW - pad;
      }
      renderCanvas();
    };

    const addTextLayer = (type) => {
      const cw = canvasRef.value ? canvasRef.value.width : 1080;
      const ch = canvasRef.value ? canvasRef.value.height : 1080;
      
      let newLayer = {
        id: Date.now(),
        text: 'শিরোনাম এখানে লিখুন',
        fontSize: 54,
        color: '#ffffff',
        font: "'Kalpurush', sans-serif",
        isBold: true,
        isItalic: false,
        align: 'center',
        rotation: 0,
        x: cw / 2,
        y: ch / 2,
        width: 0,
        height: 54
      };

      if (type === 'title') {
        newLayer.text = 'মূল শিরোনাম ১ম লাইন\nদ্বিতীয় লাইন এখানে লিখুন';
        newLayer.fontSize = 62;
        newLayer.color = '#ffffff';
      } else if (type === 'subtitle') {
        newLayer.text = 'উপ-শিরোনাম হাইলাইট বক্তব্য';
        newLayer.fontSize = 44;
        newLayer.color = '#fde047';
      } else {
        newLayer.text = 'বিস্তারিত সংবাদ বা অতিরিক্ত বক্তব্য এখানে লিখুন...';
        newLayer.fontSize = 32;
        newLayer.color = '#e2e8f0';
        newLayer.isBold = false;
      }

      card.lines.push(newLayer);
      selectText(card.lines.length - 1);
    };

    const removeTextLayer = (index) => {
      if (index !== null && card.lines[index]) {
        card.lines.splice(index, 1);
        selectedTextIndex.value = null;
        renderCanvas();
      }
    };

    const getBengaliFormattedDate = () => {
      const months = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
      const toBn = n => n.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
      const now = new Date();
      return `${toBn(now.getDate())} ${months[now.getMonth()]} ${toBn(now.getFullYear())}`;
    };

    // মূল স্টেট (স্থির ৩টি লেয়ারে থাম্বনেইল ও ফাইলের নাম যুক্ত করা হয়েছে)
    const card = reactive({
      ratio: '1:1',
      customWidth: 1080,
      customHeight: 1080,
      
      overlay: { 
        type: 'gradient',
        position: 'bottom', 
        color: '#4a0000', 
        height: 0.55, 
        opacity: 0.95 
      },
      
      // খবরের মূল ছবি
      mainImage: { 
        show: true, 
        instance: null, 
        name: '',
        thumbUrl: '',
        zoom: 1.0, 
        opacity: 1.0, 
        offsetX: 0, 
        offsetY: 0,
        rotation: 0,
        width: 0,
        height: 0
      },
      
      // চ্যানেল লোগো
      logo: { 
        show: true, 
        instance: null, 
        name: '',
        thumbUrl: '',
        x: 820, 
        y: 60, 
        width: 200, 
        height: 70, 
        rotation: 0
      },
      
      // পিএনজি ওয়াটারমার্ক
      watermark: { 
        show: true, 
        instance: null, 
        name: '',
        thumbUrl: '',
        x: 540, 
        y: 420, 
        width: 260, 
        height: 260, 
        rotation: 0, 
        opacity: 0.25 
      },

      ad: { 
        show: false, 
        text: '📢 বিজ্ঞাপন: ব্যবসার প্রচারে যোগাযোগ করুন', 
        height: 48,
        fontSize: 20,
        letterSpacing: 0.5
      },
      sticker: { show: false, type: '🔴 ব্রেকিং নিউজ', customText: '', color: '#dc2626', scale: 1.0, x: 60, y: 60, width: 180, height: 42 },
      date: { show: true, text: getBengaliFormattedDate(), fontSize: 24, x: 0, y: 0, width: 180, height: 25 },
      
      lines: [
        { id: 1, text: 'এখানে সংক্ষিপ্ত শিরোনাম ১ম লাইন\nদ্বিতীয় লাইনে অতিরিক্ত তথ্য', fontSize: 52, color: '#ffffff', font: "'Kalpurush', sans-serif", isBold: true, isItalic: false, align: 'center', rotation: 0, x: 540, y: 860, width: 0, height: 52 },
        { id: 2, text: 'এখানে সংক্ষিপ্ত শিরোনাম ২য় লাইন', fontSize: 58, color: '#fde047', font: "'Hind Siliguri', sans-serif", isBold: true, isItalic: false, align: 'center', rotation: 0, x: 540, y: 940, width: 0, height: 58 }
      ],

      customLayers: []
    });

    const addNewImageLayer = () => {
      const cw = canvasRef.value ? canvasRef.value.width : 1080;
      const ch = canvasRef.value ? canvasRef.value.height : 1080;

      card.customLayers.push({
        id: Date.now(),
        name: 'ইমেজ লেয়ার ' + (card.customLayers.length + 1) + '.png',
        thumbUrl: '',
        show: true,
        instance: null,
        x: cw / 2,
        y: ch / 2,
        width: 320,
        height: 220,
        opacity: 1.0,
        rotation: 0,
        scale: 1.0,
        freeSize: false,
        shadow1: { enable: true, color: '#000000', blur: 16, spread: 4, distance: 12, angle: 45, opacity: 75 },
        shadow2: { enable: false, color: '#000000', blur: 24, distance: 18, opacity: 50 }
      });
      selectCustomImage(card.customLayers.length - 1);
    };

    let draggedLayerIdx = null;
    const onLayerDragStart = (idx) => {
      draggedLayerIdx = idx;
    };

    const onLayerDrop = (targetIdx) => {
      if (draggedLayerIdx !== null && draggedLayerIdx !== targetIdx) {
        const item = card.customLayers.splice(draggedLayerIdx, 1)[0];
        card.customLayers.splice(targetIdx, 0, item);
        selectedImageIndex.value = targetIdx;
        renderCanvas();
      }
      draggedLayerIdx = null;
    };

    const duplicateImageLayer = (idx) => {
      if (idx !== null && card.customLayers[idx]) {
        const item = JSON.parse(JSON.stringify(card.customLayers[idx]));
        item.id = Date.now();
        item.name = 'Copy_' + item.name;
        item.x += 30;
        item.y += 30;
        item.instance = card.customLayers[idx].instance;
        item.thumbUrl = card.customLayers[idx].thumbUrl;
        card.customLayers.push(item);
        selectedImageIndex.value = card.customLayers.length - 1;
        renderCanvas();
      }
    };

    const removeImageLayer = (idx) => {
      if (idx !== null && card.customLayers[idx]) {
        card.customLayers.splice(idx, 1);
        selectedImageIndex.value = null;
        showShadowPanel.value = 0;
        renderCanvas();
      }
    };

    const resetLayerTransform = (idx) => {
      const layer = card.customLayers[idx];
      if (layer) {
        layer.rotation = 0;
        layer.scale = 1.0;
        layer.opacity = 1.0;
        layer.freeSize = false;
        renderCanvas();
      }
    };

    const RESOLUTIONS = {
      '1:1': { width: 1080, height: 1080 },
      '16:9': { width: 1280, height: 720 },
      '9:16': { width: 1080, height: 1920 }
    };

    const setCanvasResolution = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      if (card.ratio === 'custom') {
        canvas.width = Math.max(400, card.customWidth || 1080);
        canvas.height = Math.max(400, card.customHeight || 1080);
      } else {
        const res = RESOLUTIONS[card.ratio] || { width: 1080, height: 1080 };
        canvas.width = res.width;
        canvas.height = res.height;
      }
      renderCanvas();
    };

    const resetMainImageTransform = () => {
      card.mainImage.zoom = 1.0;
      card.mainImage.opacity = 1.0;
      card.mainImage.offsetX = 0;
      card.mainImage.offsetY = 0;
      card.mainImage.rotation = 0;
      renderCanvas();
    };

    const dragTarget = ref(null);
    let dragStartX = 0;
    let dragStartY = 0;
    let initialWidth = 0;
    let initialHeight = 0;
    let initialPinchAngle = 0;
    let initialPinchDist = 0;
    let initialElementAngle = 0;
    let initialElementScale = 1.0;

    const hexToRgba = (hex, opacityPercent) => {
      const c = hex || '#000000';
      const r = parseInt(c.slice(1, 3), 16) || 0;
      const g = parseInt(c.slice(3, 5), 16) || 0;
      const b = parseInt(c.slice(5, 7), 16) || 0;
      return `rgba(${r}, ${g}, ${b}, ${opacityPercent / 100})`;
    };

    const drawUnifiedBoundingFrame = (ctx, halfW, halfH) => {
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);

      const corners = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH }
      ];
      corners.forEach(c => {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(halfW, -halfH - 16, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✕', halfW, -halfH - 16);

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(0, halfH + 24, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↻', 0, halfH + 24);
    };

    // ক্যানভাস রেন্ডারিং লজিক (শ্যাডো স্ট্রেচ কেবল শ্যাডো লেয়ারেই ড্র হবে, মূল ছবিতে নয়)
    const renderCanvas = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const cw = canvas.width;
      const ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      // ১. খবরের মূল ছবি
      if (card.mainImage.show && card.mainImage.instance) {
        ctx.save();
        ctx.globalAlpha = card.mainImage.opacity;
        const img = card.mainImage.instance;
        const imgRatio = img.width / img.height;
        const canvasRatio = cw / ch;
        let baseW = (imgRatio > canvasRatio) ? ch * imgRatio : cw;
        let baseH = (imgRatio > canvasRatio) ? ch : cw / imgRatio;
        const renderW = baseW * card.mainImage.zoom;
        const renderH = baseH * card.mainImage.zoom;
        
        card.mainImage.width = renderW;
        card.mainImage.height = renderH;

        ctx.translate(cw / 2 + card.mainImage.offsetX, ch / 2 + card.mainImage.offsetY);
        ctx.rotate((card.mainImage.rotation || 0) * Math.PI / 180);
        ctx.drawImage(img, -renderW / 2, -renderH / 2, renderW, renderH);

        if (selectedSpecialItem.value === 'main') {
          drawUnifiedBoundingFrame(ctx, renderW / 2, renderH / 2);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = '#172033';
        ctx.fillRect(0, 0, cw, ch);
      }

      // ২. ওভারলে
      const isTop = card.overlay.position === 'top';
      const overlayH = ch * card.overlay.height;
      const pickedHex = card.overlay.color || '#4a0000';
      const r = parseInt(pickedHex.slice(1, 3), 16) || 0;
      const g = parseInt(pickedHex.slice(3, 5), 16) || 0;
      const b = parseInt(pickedHex.slice(5, 7), 16) || 0;
      const overlayY = isTop ? 0 : ch - overlayH;
      const alpha = card.overlay.opacity || 0.95;

      if (card.overlay.type === 'solid') {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.fillRect(0, overlayY, cw, overlayH);
      } else {
        let grad = ctx.createLinearGradient(0, overlayY, 0, overlayY + overlayH);
        if (isTop) {
          grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
          grad.addColorStop(0.60, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
          grad.addColorStop(0.40, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
          grad.addColorStop(1, `rgba(0, 0, 0, ${alpha})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, overlayY, cw, overlayH);
      }

      // ৩. ওয়াটারমার্ক লোগো
      if (card.watermark.show && card.watermark.instance) {
        ctx.save();
        ctx.globalAlpha = card.watermark.opacity;
        ctx.translate(card.watermark.x, card.watermark.y);
        ctx.rotate((card.watermark.rotation || 0) * Math.PI / 180);

        const w = card.watermark.width;
        const h = card.watermark.height;
        ctx.drawImage(card.watermark.instance, -w / 2, -h / 2, w, h);

        if (selectedSpecialItem.value === 'watermark') {
          drawUnifiedBoundingFrame(ctx, w / 2, h / 2);
        }
        ctx.restore();
      }

      // ৪. চ্যানেল লোগো
      if (card.logo.show && card.logo.instance) {
        ctx.save();
        ctx.translate(card.logo.x, card.logo.y);
        ctx.rotate((card.logo.rotation || 0) * Math.PI / 180);

        const w = card.logo.width;
        const h = card.logo.height;
        ctx.drawImage(card.logo.instance, -w / 2, -h / 2, w, h);

        if (selectedSpecialItem.value === 'logo') {
          drawUnifiedBoundingFrame(ctx, w / 2, h / 2);
        }
        ctx.restore();
      }

      // ৫. অতিরিক্ত কাস্টম ইমেজ লেয়ারসমূহ
      card.customLayers.forEach((layer, idx) => {
        if (!layer.show || !layer.instance) return;
        ctx.save();
        ctx.translate(layer.x, layer.y);
        ctx.rotate((layer.rotation || 0) * Math.PI / 180);
        ctx.globalAlpha = layer.opacity !== undefined ? layer.opacity : 1.0;

        const w = layer.width * layer.scale;
        const h = layer.height * layer.scale;
        const halfW = w / 2;
        const halfH = h / 2;

        // ড্রপ শ্যাডো ১: স্ট্রেচ (Spread) কেবল শ্যাডো প্রজেকশনেই কাজ করবে
        if (layer.shadow1 && layer.shadow1.enable) {
          ctx.save();
          const sRad = (layer.shadow1.angle || 45) * Math.PI / 180;
          const sDist = layer.shadow1.distance || 12;
          const spread = (layer.shadow1.spread || 0) * 2; // শ্যাডোর নিজস্ব পরিধি প্রসারণ

          ctx.shadowColor = hexToRgba(layer.shadow1.color, layer.shadow1.opacity);
          ctx.shadowBlur = layer.shadow1.blur;
          ctx.shadowOffsetX = Math.cos(sRad) * sDist;
          ctx.shadowOffsetY = Math.sin(sRad) * sDist;

          // অফস্ক্রিন শ্যাডো রেন্ডার (মূল ছবি স্ট্রেচ না করে শুধু শ্যাডো বাউন্ড প্রসারণ)
          ctx.drawImage(layer.instance, -halfW - spread / 2, -halfH - spread / 2, w + spread, h + spread);
          ctx.restore();
        }

        // ড্রপ শ্যাডো ২
        if (layer.shadow2 && layer.shadow2.enable) {
          ctx.save();
          ctx.shadowColor = hexToRgba(layer.shadow2.color, layer.shadow2.opacity);
          ctx.shadowBlur = layer.shadow2.blur;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = layer.shadow2.distance || 18;
          ctx.drawImage(layer.instance, -halfW, -halfH, w, h);
          ctx.restore();
        }

        // মূল ছবি: কোনো স্ট্রেচ ছাড়াই স্বাভাবিক ও নিখুঁত অনুপাতে রেন্ডার হবে
        ctx.shadowColor = 'transparent';
        ctx.drawImage(layer.instance, -halfW, -halfH, w, h);

        if (selectedImageIndex.value === idx) {
          drawUnifiedBoundingFrame(ctx, halfW, halfH);
        }
        ctx.restore();
      });

      // ৬. টেক্সট লেয়ার ড্র
      card.lines.forEach((line, idx) => {
        if (!line.text) return;
        ctx.save();
        ctx.translate(line.x, line.y);
        ctx.rotate((line.rotation || 0) * Math.PI / 180);

        const weight = line.isBold ? 'bold' : 'normal';
        const style = line.isItalic ? 'italic' : 'normal';
        ctx.font = `${style} ${weight} ${line.fontSize}px ${line.font}`;
        
        ctx.fillStyle = line.color;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;

        const subLines = line.text.split('\n');
        const lineHeight = line.fontSize * 1.25;
        let maxLineWidth = 0;

        subLines.forEach(sub => {
          const m = ctx.measureText(sub);
          if (m.width > maxLineWidth) maxLineWidth = m.width;
        });

        const totalTextHeight = subLines.length * lineHeight;
        line.width = maxLineWidth;
        line.height = totalTextHeight;

        const align = line.align || 'center';
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';

        let startY = -totalTextHeight / 2 + (lineHeight / 2);
        subLines.forEach(sub => {
          let lineX = 0;
          if (align === 'left') lineX = -maxLineWidth / 2;
          if (align === 'right') lineX = maxLineWidth / 2;
          ctx.fillText(sub, lineX, startY);
          startY += lineHeight;
        });

        if (selectedTextIndex.value === idx) {
          drawUnifiedBoundingFrame(ctx, (maxLineWidth + 24) / 2, (totalTextHeight + 20) / 2);
        }

        ctx.restore();
      });

      // ৭. বিজ্ঞাপন ব্যানার
      if (card.ad.show) {
        ctx.save();
        const adH = card.ad.height;
        const adY = ch - adH;
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, adY, cw, adH);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${card.ad.fontSize || 20}px 'Hind Siliguri', sans-serif`;
        ctx.letterSpacing = `${card.ad.letterSpacing || 0.5}px`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(card.ad.text, cw / 2, adY + (adH / 2));
        ctx.restore();
      }
    };

    watch(card, () => renderCanvas(), { deep: true });

    const getCanvasCoords = (clientX, clientY) => {
      const canvas = canvasRef.value;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    };

    const startDrag = (e) => {
      const { x, y } = getCanvasCoords(e.clientX, e.clientY);

      let activeItem = null;
      let itemType = '';

      if (selectedImageIndex.value !== null) {
        activeItem = card.customLayers[selectedImageIndex.value];
        itemType = 'custom';
      } else if (selectedSpecialItem.value === 'main') {
        const cw = canvasRef.value.width;
        const ch = canvasRef.value.height;
        activeItem = {
          x: cw / 2 + card.mainImage.offsetX,
          y: ch / 2 + card.mainImage.offsetY,
          width: card.mainImage.width,
          height: card.mainImage.height,
          rotation: card.mainImage.rotation || 0
        };
        itemType = 'main';
      } else if (selectedSpecialItem.value === 'logo') {
        activeItem = card.logo;
        itemType = 'logo';
      } else if (selectedSpecialItem.value === 'watermark') {
        activeItem = card.watermark;
        itemType = 'watermark';
      } else if (selectedTextIndex.value !== null) {
        activeItem = card.lines[selectedTextIndex.value];
        itemType = 'text';
      }

      if (activeItem) {
        const rad = (activeItem.rotation || 0) * Math.PI / 180;
        const dx = x - activeItem.x;
        const dy = y - activeItem.y;
        const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
        const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);

        const halfW = (itemType === 'text') ? (activeItem.width + 24) / 2 : ((activeItem.width * (activeItem.scale || 1)) / 2);
        const halfH = (itemType === 'text') ? (activeItem.height + 20) / 2 : ((activeItem.height * (activeItem.scale || 1)) / 2);

        // ডিলিট
        if (Math.hypot(lx - halfW, ly - (-halfH - 16)) <= 16) {
          if (itemType === 'custom') removeImageLayer(selectedImageIndex.value);
          if (itemType === 'text') removeTextLayer(selectedTextIndex.value);
          if (itemType === 'main') { card.mainImage.instance = null; card.mainImage.thumbUrl = ''; card.mainImage.name = ''; deselectAll(); }
          if (itemType === 'logo') { card.logo.show = false; deselectAll(); }
          if (itemType === 'watermark') { card.watermark.show = false; deselectAll(); }
          return;
        }

        // রোটেট
        if (Math.hypot(lx - 0, ly - (halfH + 24)) <= 18) {
          dragTarget.value = `${itemType}-rotate`;
          return;
        }

        // কর্নার স্কেল
        const isCorner = Math.hypot(lx - halfW, ly - halfH) <= 16 ||
                         Math.hypot(lx - (-halfW), ly - halfH) <= 16 ||
                         Math.hypot(lx - halfW, ly - (-halfH)) <= 16 ||
                         Math.hypot(lx - (-halfW), ly - (-halfH)) <= 16;
        if (isCorner) {
          dragTarget.value = `${itemType}-resize`;
          dragStartX = x;
          dragStartY = y;
          initialWidth = activeItem.width;
          initialHeight = activeItem.height;
          initialElementScale = activeItem.scale || 1.0;
          return;
        }
      }

      // কাস্টম ইমেজ
      for (let i = card.customLayers.length - 1; i >= 0; i--) {
        const layer = card.customLayers[i];
        if (!layer.show || !layer.instance) continue;
        const rad = (layer.rotation || 0) * Math.PI / 180;
        const dx = x - layer.x;
        const dy = y - layer.y;
        const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
        const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);
        const halfW = (layer.width * layer.scale) / 2;
        const halfH = (layer.height * layer.scale) / 2;

        if (lx >= -halfW && lx <= halfW && ly >= -halfH && ly <= halfH) {
          selectCustomImage(i);
          dragTarget.value = 'custom-move';
          dragStartX = x - layer.x;
          dragStartY = y - layer.y;
          renderCanvas();
          return;
        }
      }

      // টেক্সট
      for (let i = card.lines.length - 1; i >= 0; i--) {
        const line = card.lines[i];
        const rad = (line.rotation || 0) * Math.PI / 180;
        const dx = x - line.x;
        const dy = y - line.y;
        const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
        const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);
        const halfW = (line.width + 24) / 2;
        const halfH = (line.height + 20) / 2;

        if (lx >= -halfW && lx <= halfW && ly >= -halfH && ly <= halfH) {
          selectText(i);
          dragTarget.value = 'text-move';
          dragStartX = x - line.x;
          dragStartY = y - line.y;
          renderCanvas();
          return;
        }
      }

      // লোগো
      if (card.logo.show && card.logo.instance) {
        const lw = card.logo.width;
        const lh = card.logo.height;
        if (x >= card.logo.x - lw / 2 && x <= card.logo.x + lw / 2 && y >= card.logo.y - lh / 2 && y <= card.logo.y + lh / 2) {
          selectedSpecialItem.value = 'logo';
          selectedImageIndex.value = null;
          selectedTextIndex.value = null;
          dragTarget.value = 'logo-move';
          dragStartX = x - card.logo.x;
          dragStartY = y - card.logo.y;
          renderCanvas();
          return;
        }
      }

      // ওয়াটারমার্ক
      if (card.watermark.show && card.watermark.instance) {
        const ww = card.watermark.width;
        const wh = card.watermark.height;
        if (x >= card.watermark.x - ww / 2 && x <= card.watermark.x + ww / 2 && y >= card.watermark.y - wh / 2 && y <= card.watermark.y + wh / 2) {
          selectedSpecialItem.value = 'watermark';
          selectedImageIndex.value = null;
          selectedTextIndex.value = null;
          dragTarget.value = 'watermark-move';
          dragStartX = x - card.watermark.x;
          dragStartY = y - card.watermark.y;
          renderCanvas();
          return;
        }
      }

      // মূল ব্যাকগ্রাউন্ড
      if (card.mainImage.show && card.mainImage.instance) {
        selectedSpecialItem.value = 'main';
        selectedImageIndex.value = null;
        selectedTextIndex.value = null;
        dragTarget.value = 'main-move';
        dragStartX = x - card.mainImage.offsetX;
        dragStartY = y - card.mainImage.offsetY;
        renderCanvas();
        return;
      }

      deselectAll();
    };

    const handleTouchStart = (e) => {
      if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        initialPinchAngle = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * (180 / Math.PI);
        initialPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

        if (selectedTextIndex.value !== null) {
          initialElementAngle = card.lines[selectedTextIndex.value].rotation || 0;
          dragTarget.value = 'pinch-text';
          return;
        }
        if (selectedImageIndex.value !== null) {
          const layer = card.customLayers[selectedImageIndex.value];
          initialElementAngle = layer.rotation || 0;
          initialElementScale = layer.scale;
          dragTarget.value = 'pinch-custom';
          return;
        }
      }
      if (e.touches.length === 1) {
        startDrag({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
      }
    };

    const handleTouchMove = (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const currentAngle = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * (180 / Math.PI);
        const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const diffAngle = currentAngle - initialPinchAngle;

        if (dragTarget.value === 'pinch-text' && selectedTextIndex.value !== null) {
          card.lines[selectedTextIndex.value].rotation = Math.round((initialElementAngle + diffAngle) % 360);
          renderCanvas();
          return;
        }
        if (dragTarget.value === 'pinch-custom' && selectedImageIndex.value !== null) {
          const layer = card.customLayers[selectedImageIndex.value];
          layer.rotation = Math.round((initialElementAngle + diffAngle) % 360);
          const scaleFactor = currentDist / initialPinchDist;
          layer.scale = Math.max(0.1, Math.min(3.0, initialElementScale * scaleFactor));
          renderCanvas();
          return;
        }
      }
      if (e.touches.length === 1) {
        moveDrag({ clientX: e.touches[0].clientX, clientY: e.touches[0].clientY });
      }
    };

    const moveDrag = (e) => {
      if (!dragTarget.value) return;
      const { x, y } = getCanvasCoords(e.clientX, e.clientY);

      if (dragTarget.value === 'custom-move' && selectedImageIndex.value !== null) {
        const layer = card.customLayers[selectedImageIndex.value];
        layer.x = Math.round(x - dragStartX);
        layer.y = Math.round(y - dragStartY);
      } else if (dragTarget.value === 'text-move' && selectedTextIndex.value !== null) {
        const line = card.lines[selectedTextIndex.value];
        line.x = Math.round(x - dragStartX);
        line.y = Math.round(y - dragStartY);
      } else if (dragTarget.value === 'logo-move') {
        card.logo.x = Math.round(x - dragStartX);
        card.logo.y = Math.round(y - dragStartY);
      } else if (dragTarget.value === 'watermark-move') {
        card.watermark.x = Math.round(x - dragStartX);
        card.watermark.y = Math.round(y - dragStartY);
      } else if (dragTarget.value === 'main-move') {
        card.mainImage.offsetX = Math.round(x - dragStartX);
        card.mainImage.offsetY = Math.round(y - dragStartY);
      }
      else if (dragTarget.value.endsWith('-rotate')) {
        let active = null;
        if (selectedImageIndex.value !== null) active = card.customLayers[selectedImageIndex.value];
        if (selectedTextIndex.value !== null) active = card.lines[selectedTextIndex.value];
        if (selectedSpecialItem.value === 'logo') active = card.logo;
        if (selectedSpecialItem.value === 'watermark') active = card.watermark;
        if (selectedSpecialItem.value === 'main') active = card.mainImage;

        if (active) {
          const angleRad = Math.atan2(y - (active.y || canvasRef.value.height/2), x - (active.x || canvasRef.value.width/2));
          active.rotation = Math.round((angleRad * 180 / Math.PI - 90) % 360);
        }
      }
      else if (dragTarget.value.endsWith('-resize')) {
        let active = null;
        if (selectedImageIndex.value !== null) active = card.customLayers[selectedImageIndex.value];
        if (selectedSpecialItem.value === 'logo') active = card.logo;
        if (selectedSpecialItem.value === 'watermark') active = card.watermark;
        if (selectedSpecialItem.value === 'main') active = card.mainImage;

        if (active) {
          const delta = (x - dragStartX);
          if (active.freeSize) {
            active.width = Math.max(40, initialWidth + delta);
            active.height = Math.max(40, initialHeight + (y - dragStartY));
          } else {
            const aspect = initialWidth / initialHeight;
            const newW = Math.max(40, initialWidth + delta * 2);
            active.width = newW;
            active.height = newW / aspect;
          }
        }
      }

      renderCanvas();
    };

    const stopDrag = () => {
      dragTarget.value = null;
    };

    const handleWheelZoom = (e) => {
      if (!card.mainImage.instance) return;
      e.preventDefault();
      const zoomDelta = e.deltaY < 0 ? 0.05 : -0.05;
      card.mainImage.zoom = Math.min(Math.max(1.0, card.mainImage.zoom + zoomDelta), 3.0);
    };

    // কাস্টম ইমেজ আপলোড
    const handleLayerFileUpload = (e, idx) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const layer = card.customLayers[idx];
          if (layer) {
            layer.instance = img;
            layer.name = file.name || 'image.png';
            layer.thumbUrl = ev.target.result;
            const aspect = img.width / img.height;
            layer.width = 300;
            layer.height = 300 / aspect;
            renderCanvas();
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    };

    // স্থির তিন লেয়ারের ফাইল আপলোড (থাম্বনেইল ও ফাইলের নাম সংরক্ষণ সহ)
    const handleFileUpload = (e, type) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          if (type === 'main') {
            card.mainImage.instance = img;
            card.mainImage.name = file.name;
            card.mainImage.thumbUrl = event.target.result;
            card.mainImage.offsetX = 0;
            card.mainImage.offsetY = 0;
            selectedSpecialItem.value = 'main';
          } else if (type === 'logo') {
            card.logo.instance = img;
            card.logo.name = file.name;
            card.logo.thumbUrl = event.target.result;
            const aspect = img.width / img.height;
            card.logo.height = 70;
            card.logo.width = 70 * aspect;
            selectedSpecialItem.value = 'logo';
          } else if (type === 'watermark') {
            card.watermark.instance = img;
            card.watermark.name = file.name;
            card.watermark.thumbUrl = event.target.result;
            const aspect = img.width / img.height;
            card.watermark.width = 260;
            card.watermark.height = 260 / aspect;
            selectedSpecialItem.value = 'watermark';
          }
          renderCanvas();
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    };

    const downloadCard = () => {
      const canvas = canvasRef.value;
      if (!canvas) return;
      deselectAll();
      setTimeout(() => {
        const link = document.createElement('a');
        link.download = `news_photocard_${Date.now()}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 1.0);
        link.click();
      }, 50);
    };

    onMounted(() => {
      checkSavedLicense();
      setCanvasResolution();

      window.addEventListener('mousemove', moveDrag);
      window.addEventListener('mouseup', stopDrag);

      if (document.fonts) {
        document.fonts.ready.then(() => renderCanvas());
      }
    });

    return {
      activeTab,
      toggleTab,
      logoutLicense,
      isLicensed,
      licenseInputKey,
      isVerifying,
      licenseMsg,
      licenseMsgColor,
      validateLicense,
      canvasRef,
      card,
      selectedTextIndex,
      selectedText,
      selectedImageIndex,
      selectedSpecialItem,
      selectedCustomLayer,
      showShadowPanel,
      toggleShadowPanel,
      deselectAll,
      selectText,
      selectCustomImage,
      onCanvasViewportClick,
      stepFontSize,
      snapTextPosition,
      addTextLayer,
      removeTextLayer,
      addNewImageLayer,
      duplicateImageLayer,
      removeImageLayer,
      resetLayerTransform,
      onLayerDragStart,
      onLayerDrop,
      handleLayerFileUpload,
      setCanvasResolution,
      renderCanvas,
      resetMainImageTransform,
      startDrag,
      handleTouchStart,
      handleTouchMove,
      stopDrag,
      handleWheelZoom,
      handleFileUpload,
      downloadCard
    };
  }
}).mount('#app');
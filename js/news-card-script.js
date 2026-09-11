/**
 * ====================================================================
 * News Card Studio - Core Engine (Vue.js 3 + Canvas + Supabase)
 * ====================================================================
 */

(function () {
  'use strict';

  const { createApp, ref, reactive, computed, onMounted, watch } = Vue;

  createApp({
    setup() {
      // ==========================================
      // ১. Supabase লাইসেন্সিং কনফিগারেশন
      // ==========================================
      const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL"; // আপনার Supabase Project URL বসান
      const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY"; // আপনার Anon Key বসান

      let _supabase = null;
      try {
        if (window.supabase) {
          _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        }
      } catch (e) {
        console.warn("Supabase init warning:", e);
      }

      const isLicensed = ref(false);
      const licenseInputKey = ref('');
      const isVerifying = ref(false);
      const licenseMsg = ref('');
      const licenseMsgColor = ref('#ef4444');

      const validateLicense = async () => {
        const key = licenseInputKey.value.trim();
        if (!key) {
          licenseMsg.value = 'লাইসেন্স কী প্রবেশ করান!';
          licenseMsgColor.value = '#ef4444';
          return;
        }

        if (!_supabase) {
          licenseMsg.value = 'সার্ভার সংযোগ পাওয়া যায়নি!';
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

          if (error || !data) {
            licenseMsg.value = 'অবৈধ বা নিষ্ক্রিয় লাইসেন্স কী!';
            licenseMsgColor.value = '#ef4444';
            isVerifying.value = false;
            return;
          }

          if (data.expires_at && new Date(data.expires_at) < new Date()) {
            licenseMsg.value = 'লাইসেন্সের মেয়াদ শেষ হয়ে গেছে!';
            licenseMsgColor.value = '#ef4444';
            isVerifying.value = false;
            return;
          }

          localStorage.setItem('docu_news_license', key);
          isLicensed.value = true;
        } catch (err) {
          licenseMsg.value = 'যাচাইয়ের সময় সংযোগ ত্রুটি হয়েছে!';
          licenseMsgColor.value = '#ef4444';
        } finally {
          isVerifying.value = false;
        }
      };

      const checkSavedLicense = async () => {
        const saved = localStorage.getItem('docu_news_license');
        if (!saved) {
          isLicensed.value = false;
          return;
        }
        isLicensed.value = true;

        if (_supabase) {
          const { data } = await _supabase
            .from('licenses')
            .select('is_active, expires_at')
            .eq('license_key', saved)
            .single();

          if (!data || !data.is_active || (data.expires_at && new Date(data.expires_at) < new Date())) {
            localStorage.removeItem('docu_news_license');
            isLicensed.value = false;
          }
        }
      };

      // ==========================================
      // ২. সাধারণ স্টেট ও বাংলা তারিখ
      // ==========================================
      const currentTab = ref('text');
      const canvasRef = ref(null);
      const isHeadlinesOpen = ref(true);
      const draggingLayerId = ref(null);

      const getBengaliFormattedDate = () => {
        const months = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
        const toBn = n => n.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
        const now = new Date();
        return `${toBn(now.getDate())} ${months[now.getMonth()]} ${toBn(now.getFullYear())}`;
      };

      // কেন্দ্রীয় রিয়্যাক্টিভ অবজেক্ট
      const card = reactive({
        ratio: '1:1',
        customCanvas: {
          width: 1200,
          height: 630
        },
        overlay: {
          show: true,
          position: 'bottom', // 'bottom', 'top', 'left', 'right'
          type: 'gradient',   // 'gradient', 'solid'
          color: '#4a0000',
          sizeRatio: 0.55,
          opacity: 0.95
        },
        // স্থির ৩টি বেস লেয়ার (Fixed Layers)
        fixedLayers: [
          {
            id: 'main_bg',
            name: '🌄 খবরের মূল ছবি',
            instance: null,
            visible: true,
            isExpanded: true,
            x: 0,
            y: 0,
            scale: 1.0,
            opacity: 1.0,
            isDragging: false,
            dragStartX: 0,
            dragStartY: 0
          },
          {
            id: 'watermark',
            name: '🛡️ পিএনজি ওয়াটারমার্ক',
            instance: null,
            visible: true,
            isExpanded: false,
            x: 400,
            y: 350,
            baseWidth: 260,
            baseHeight: 260,
            scale: 1.0,
            opacity: 0.35,
            isDragging: false,
            dragStartX: 0,
            dragStartY: 0
          },
          {
            id: 'logo',
            name: '🏷️ চ্যানেল লোগো',
            instance: null,
            visible: true,
            isExpanded: false,
            x: 820,
            y: 50,
            baseWidth: 200,
            baseHeight: 70,
            scale: 1.0,
            opacity: 1.0,
            isDragging: false,
            dragStartX: 0,
            dragStartY: 0
          }
        ],
        // অতিরিক্ত কাস্টম ইমেজ লেয়ারসমূহ (Reorderable via Drag & Drop)
        customLayers: [],
        ad: {
          show: false,
          mode: 'text',
          text: '📢 বিজ্ঞাপন: আপনার ব্যবসার প্রচারে আমাদের সাথে যোগাযোগ করুন',
          textColor: '#ffffff',
          bgColor: '#b91c1c',
          height: 52,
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
            y: 840,
            width: 0,
            height: 52,
            isDragging: false,
            dragStartX: 0,
            dragStartY: 0,
            customPositioned: false
          },
          {
            text: 'এখানে সংক্ষিপ্ত শিরোনাম ২য় লাইন\nআরেকটি লাইন চাইলে যোগ করতে পারেন',
            fontSize: 58,
            spacing: 0.5,
            color: '#fde047',
            font: "'Hind Siliguri', sans-serif",
            isBold: true,
            align: 'center', // ডিফল্ট সেন্টার অ্যালাইনমেন্ট ('left', 'center', 'right', 'justify')
            x: 540,
            y: 920,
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

      const fixedLayers = computed(() => card.fixedLayers);
      const customLayers = computed(() => card.customLayers);

      const RESOLUTIONS = {
        '1:1': { width: 1080, height: 1080 },
        '16:9': { width: 1280, height: 720 },
        '9:16': { width: 1080, height: 1920 }
      };

      // ==========================================
      // ৩. লেআউট ও পজিশনিং ক্যালকুলেশন
      // ==========================================
      const calculateDefaultPositions = () => {
        const canvas = canvasRef.value;
        if (!canvas) return;
        const cw = canvas.width;
        const ch = canvas.height;
        const pos = card.overlay.position;
        const overlaySize = (pos === 'left' || pos === 'right') ? (cw * card.overlay.sizeRatio) : (ch * card.overlay.sizeRatio);

        const logoLayer = card.fixedLayers.find(l => l.id === 'logo');
        if (logoLayer) {
          logoLayer.x = cw - logoLayer.baseWidth - 50;
          logoLayer.y = (pos === 'top') ? 40 : (pos === 'left' ? 50 : ch * 0.62);
        }

        const watermarkLayer = card.fixedLayers.find(l => l.id === 'watermark');
        if (watermarkLayer) {
          watermarkLayer.x = (cw - watermarkLayer.baseWidth) / 2;
          watermarkLayer.y = (ch - watermarkLayer.baseHeight) * 0.45;
        }

        if (!card.sticker.customPositioned) {
          card.sticker.x = cw * 0.05;
          card.sticker.y = pos === 'top' ? overlaySize - 55 : (pos === 'bottom' ? ch - overlaySize + 20 : 60);
        }

        if (!card.date.customPositioned) {
          card.date.x = cw - (cw * 0.05);
          card.date.y = pos === 'top' ? 50 : ch - (ch * 0.035);
        }

        if (!card.badge.customPositioned) {
          card.badge.x = cw * 0.05;
          card.badge.y = pos === 'top' ? overlaySize + 35 : ch - overlaySize - 15;
        }

        // ৩টি শিরোনামের প্লেসমেন্ট
        let startY = ch - 220;
        if (pos === 'top') startY = 120;
        else if (pos === 'left' || pos === 'right') startY = ch * 0.55;

        if (!card.lines[0].customPositioned) { card.lines[0].x = cw / 2; card.lines[0].y = startY; }
        if (!card.lines[1].customPositioned) { card.lines[1].x = cw / 2; card.lines[1].y = startY + 70; }
        if (!card.lines[2].customPositioned) { card.lines[2].x = cw / 2; card.lines[2].y = startY + 150; }
      };

      const setCanvasResolution = () => {
        const canvas = canvasRef.value;
        if (!canvas) return;

        if (card.ratio === 'custom') {
          canvas.width = Math.max(300, card.customCanvas.width || 1200);
          canvas.height = Math.max(300, card.customCanvas.height || 630);
        } else {
          const res = RESOLUTIONS[card.ratio] || { width: 1080, height: 1080 };
          canvas.width = res.width;
          canvas.height = res.height;
        }
        calculateDefaultPositions();
        renderCanvas();
      };

      const resetPositions = () => {
        card.date.customPositioned = false;
        card.badge.customPositioned = false;
        card.sticker.customPositioned = false;
        card.lines.forEach(l => l.customPositioned = false);
        calculateDefaultPositions();
        renderCanvas();
      };

      const handleOverlayPositionChange = () => {
        resetPositions();
      };

      const resetMainBgPosition = () => {
        const bg = card.fixedLayers.find(l => l.id === 'main_bg');
        if (bg) {
          bg.x = 0;
          bg.y = 0;
          bg.scale = 1.0;
          renderCanvas();
        }
      };

      // ==========================================
      // ৪. কাস্টম লেয়ার ও ড্র্যাগ-অ্যান্ড-ড্রপ রিঅর্ডার
      // ==========================================
      const addNewImageLayer = () => {
        const newId = 'custom_' + Date.now();
        card.customLayers.push({
          id: newId,
          name: `🖼️ ইমেজ লেয়ার ${card.customLayers.length + 1}`,
          instance: null,
          visible: true,
          isExpanded: true,
          x: 160,
          y: 160,
          baseWidth: 220,
          baseHeight: 220,
          scale: 1.0,
          freeTransform: false,
          customWidth: 220,
          customHeight: 220,
          rotation: 0,
          opacity: 1.0,
          // ড্রপ শ্যাডো ১ (With Spread)
          shadow1: {
            enabled: true,
            color: '#000000',
            blur: 16,
            spread: 4,
            distance: 12,
            angle: 45,
            opacity: 0.75
          },
          // ড্রপ শ্যাডো ২ (With Spread)
          shadow2: {
            enabled: false,
            color: '#000000',
            blur: 28,
            spread: 8,
            distance: 20,
            angle: 135,
            opacity: 0.45
          },
          isDragging: false,
          dragStartX: 0,
          dragStartY: 0
        });
        renderCanvas();
      };

      const deleteLayer = (id) => {
        const idx = card.customLayers.findIndex(l => l.id === id);
        if (idx !== -1) {
          card.customLayers.splice(idx, 1);
          renderCanvas();
        }
      };

      const moveCustomLayer = (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= card.customLayers.length) return;
        const temp = card.customLayers[index];
        card.customLayers[index] = card.customLayers[targetIndex];
        card.customLayers[targetIndex] = temp;
        renderCanvas();
      };

      // HTML5 UI Drag & Drop রিঅর্ডার
      const handleDragStart = (e, id) => {
        draggingLayerId.value = id;
        e.dataTransfer.effectAllowed = 'move';
      };

      const handleDragOver = (e, overId) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      };

      const handleDrop = (e, targetId) => {
        e.preventDefault();
        const draggedId = draggingLayerId.value;
        if (!draggedId || draggedId === targetId) return;

        const fromIndex = card.customLayers.findIndex(l => l.id === draggedId);
        const toIndex = card.customLayers.findIndex(l => l.id === targetId);

        if (fromIndex !== -1 && toIndex !== -1) {
          const item = card.customLayers.splice(fromIndex, 1)[0];
          card.customLayers.splice(toIndex, 0, item);
          renderCanvas();
        }
        draggingLayerId.value = null;
      };

      const handleDragEnd = () => {
        draggingLayerId.value = null;
      };

      const resetLayerTransform = (layer) => {
        layer.scale = 1.0;
        layer.rotation = 0;
        layer.freeTransform = false;
        layer.customWidth = layer.baseWidth;
        layer.customHeight = layer.baseHeight;
        renderCanvas();
      };

      const handleLayerFileUpload = (e, targetLayer) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            targetLayer.instance = img;
            const aspect = img.width / img.height;
            if (targetLayer.id === 'main_bg') {
              targetLayer.scale = 1.0;
            } else if (targetLayer.id === 'logo') {
              targetLayer.baseHeight = 70;
              targetLayer.baseWidth = 70 * aspect;
            } else if (targetLayer.id === 'watermark') {
              targetLayer.baseWidth = 260;
              targetLayer.baseHeight = 260 / aspect;
            } else {
              targetLayer.baseWidth = 220;
              targetLayer.baseHeight = 220 / aspect;
              targetLayer.customWidth = Math.round(targetLayer.baseWidth);
              targetLayer.customHeight = Math.round(targetLayer.baseHeight);
            }
            targetLayer.visible = true;
            renderCanvas();
          };
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      };

      // ==========================================
      // ৫. ড্রপ শ্যাডো রেন্ডার হেল্পার (With Spread)
      // ==========================================
      const applyShadowPass = (ctx, layer, shadowConf, drawW, drawH) => {
        if (!shadowConf || !shadowConf.enabled) return;

        ctx.save();
        const rad = (shadowConf.angle * Math.PI) / 180;
        const offsetX = Math.cos(rad) * shadowConf.distance;
        const offsetY = Math.sin(rad) * shadowConf.distance;

        const hex = shadowConf.color || '#000000';
        const r = parseInt(hex.slice(1, 3), 16) || 0;
        const g = parseInt(hex.slice(3, 5), 16) || 0;
        const b = parseInt(hex.slice(5, 7), 16) || 0;
        const alpha = shadowConf.opacity !== undefined ? shadowConf.opacity : 0.75;

        ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.shadowBlur = shadowConf.blur || 0;
        ctx.shadowOffsetX = offsetX;
        ctx.shadowOffsetY = offsetY;

        // Spread স্ট্রেচআউট বাস্তবায়ন
        const sp = shadowConf.spread || 0;
        const spW = drawW + (sp * 2);
        const spH = drawH + (sp * 2);

        // শ্যাডো কাস্ট করার জন্য ড্র
        ctx.drawImage(layer.instance, -spW / 2, -spH / 2, spW, spH);
        ctx.restore();
      };

      // ==========================================
      // ৬. ক্যানভাস কোর রেন্ডারিং ইঞ্জিন
      // ==========================================
      const renderCanvas = () => {
        const canvas = canvasRef.value;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const cw = canvas.width;
        const ch = canvas.height;
        ctx.clearRect(0, 0, cw, ch);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, cw, ch);

        // [১] স্থির ব্যাকগ্রাউন্ড ছবি
        const bgLayer = card.fixedLayers.find(l => l.id === 'main_bg');
        if (bgLayer && bgLayer.visible && bgLayer.instance) {
          ctx.save();
          ctx.globalAlpha = bgLayer.opacity;
          const img = bgLayer.instance;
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

          const renderW = baseW * bgLayer.scale;
          const renderH = baseH * bgLayer.scale;
          const drawX = (cw - renderW) / 2 + bgLayer.x;
          const drawY = (ch - renderH) / 2 + bgLayer.y;

          ctx.drawImage(img, drawX, drawY, renderW, renderH);
          ctx.restore();
        }

        // [২] পিএনজি ওয়াটারমার্ক
        const watermarkLayer = card.fixedLayers.find(l => l.id === 'watermark');
        if (watermarkLayer && watermarkLayer.visible && watermarkLayer.instance) {
          ctx.save();
          ctx.globalAlpha = watermarkLayer.opacity;
          const w = watermarkLayer.baseWidth * watermarkLayer.scale;
          const h = watermarkLayer.baseHeight * watermarkLayer.scale;
          ctx.drawImage(watermarkLayer.instance, watermarkLayer.x, watermarkLayer.y, w, h);
          ctx.restore();
        }

        // [৩] ডাইনামিক ওভারলে (৪-মুখী: Bottom, Top, Left, Right)
        if (card.overlay.show) {
          ctx.save();
          const pos = card.overlay.position;
          const pickedHex = card.overlay.color || '#4a0000';
          const r = parseInt(pickedHex.slice(1, 3), 16) || 0;
          const g = parseInt(pickedHex.slice(3, 5), 16) || 0;
          const b = parseInt(pickedHex.slice(5, 7), 16) || 0;
          const alpha = card.overlay.opacity !== undefined ? card.overlay.opacity : 0.95;

          let ovX = 0, ovY = 0, ovW = cw, ovH = ch;
          let grad = null;

          if (pos === 'bottom') {
            ovH = ch * card.overlay.sizeRatio;
            ovY = ch - ovH;
            if (card.overlay.type === 'gradient') {
              grad = ctx.createLinearGradient(0, ovY, 0, ch);
              grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
              grad.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, ${0.55 * alpha})`);
              grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
              grad.addColorStop(1, `rgba(0, 0, 0, ${alpha})`);
            }
          } else if (pos === 'top') {
            ovH = ch * card.overlay.sizeRatio;
            ovY = 0;
            if (card.overlay.type === 'gradient') {
              grad = ctx.createLinearGradient(0, 0, 0, ovH);
              grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
              grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
              grad.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, ${0.55 * alpha})`);
              grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            }
          } else if (pos === 'left') {
            ovW = cw * card.overlay.sizeRatio;
            ovX = 0;
            if (card.overlay.type === 'gradient') {
              grad = ctx.createLinearGradient(0, 0, ovW, 0);
              grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
              grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
              grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            }
          } else if (pos === 'right') {
            ovW = cw * card.overlay.sizeRatio;
            ovX = cw - ovW;
            if (card.overlay.type === 'gradient') {
              grad = ctx.createLinearGradient(cw - ovW, 0, cw, 0);
              grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
              grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.95 * alpha})`);
              grad.addColorStop(1, `rgba(0, 0, 0, ${alpha})`);
            }
          }

          ctx.fillStyle = (card.overlay.type === 'solid' || !grad) ? `rgba(${r}, ${g}, ${b}, ${alpha})` : grad;
          ctx.fillRect(ovX, ovY, ovW, ovH);
          ctx.restore();
        }

        // [৪] অতিরিক্ত ড্র্যাগেবল কাস্টম ইমেজ লেয়ারসমূহ (Dual Shadows সহ)
        card.customLayers.forEach(layer => {
          if (!layer.visible || !layer.instance) return;

          ctx.save();
          ctx.globalAlpha = layer.opacity;

          const finalW = layer.freeTransform ? layer.customWidth : (layer.baseWidth * layer.scale);
          const finalH = layer.freeTransform ? layer.customHeight : (layer.baseHeight * layer.scale);

          const centerX = layer.x + (finalW / 2);
          const centerY = layer.y + (finalH / 2);

          ctx.translate(centerX, centerY);
          ctx.rotate((layer.rotation * Math.PI) / 180);

          // শ্যাডো ২ পাস (যদি অন থাকে)
          applyShadowPass(ctx, layer, layer.shadow2, finalW, finalH);
          // শ্যাডো ১ পাস (যদি অন থাকে)
          applyShadowPass(ctx, layer, layer.shadow1, finalW, finalH);

          // আসল মূল ইমেজ ড্র
          ctx.drawImage(layer.instance, -finalW / 2, -finalH / 2, finalW, finalH);
          ctx.restore();
        });

        // [৫] চ্যানেল লোগো
        const logoLayer = card.fixedLayers.find(l => l.id === 'logo');
        if (logoLayer && logoLayer.visible && logoLayer.instance) {
          ctx.save();
          ctx.globalAlpha = logoLayer.opacity;
          const w = logoLayer.baseWidth * logoLayer.scale;
          const h = logoLayer.baseHeight * logoLayer.scale;
          ctx.drawImage(logoLayer.instance, logoLayer.x, logoLayer.y, w, h);
          ctx.restore();
        }

        // [৬] স্টিকার ড্র
        if (card.sticker.show) {
          ctx.save();
          const text = card.sticker.type === 'custom' ? (card.sticker.customText.trim() || 'ব্রেকিং') : card.sticker.type;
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

        // [৭] ৩টি শিরোনাম ড্র (২য় লাইনে মাল্টিপল লাইন ও অ্যালাইনমেন্ট সাপোর্ট)
        card.lines.forEach((line, idx) => {
          if (!line.text) return;
          ctx.save();
          const clampedFontSize = Math.min(line.fontSize, Math.round(cw * 0.09));
          const weight = line.isBold ? 'bold' : 'normal';
          ctx.font = `${weight} ${clampedFontSize}px ${line.font}`;
          ctx.letterSpacing = `${line.spacing}px`;
          ctx.fillStyle = line.color;

          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 4;
          // renderCanvas-এর ভেতর শিরোনাম আঁকার লুপে:
          ctx.textBaseline = 'alphabetic'; // অথবা 'top'
          const textLines = line.text.split('\n');
          const lineGap = clampedFontSize * 1.25;
          const align = (idx === 1 && line.align) ? line.align : 'center';

          // প্রতিটি সাব-লাইনের প্রস্থ মাপা
          const measuredLines = textLines.map(t => ({
            text: t,
            width: ctx.measureText(t).width
          }));
          const maxW = Math.max(...measuredLines.map(l => l.width), 10);
          const boundW = Math.min(maxW, cw * 0.92);

          let currentY = line.y;

          measuredLines.forEach((item, sIdx) => {
            const yPos = currentY + (sIdx * lineGap);
            const subText = item.text;

            if (align === 'left') {
              ctx.textAlign = 'left';
              ctx.fillText(subText, line.x - (boundW / 2), yPos, cw * 0.92);
            } else if (align === 'right') {
              ctx.textAlign = 'right';
              ctx.fillText(subText, line.x + (boundW / 2), yPos, cw * 0.92);
            } else if (align === 'justify' && sIdx < measuredLines.length - 1) {
              // Justify মোড: শেষ লাইন ছাড়া বাকি লাইনের শব্দের মাঝে ফাঁকা জায়গা বৃদ্ধি
              const words = subText.trim().split(/\s+/);
              if (words.length > 1) {
                const totalWordWidth = words.reduce((acc, w) => acc + ctx.measureText(w).width, 0);
                const spaceCount = words.length - 1;
                const totalSpace = boundW - totalWordWidth;
                const spaceWidth = Math.max(totalSpace / spaceCount, 0);

                let currX = line.x - (boundW / 2);
                ctx.textAlign = 'left';
                words.forEach(word => {
                  ctx.fillText(word, currX, yPos);
                  currX += ctx.measureText(word).width + spaceWidth;
                });
              } else {
                ctx.textAlign = 'center';
                ctx.fillText(subText, line.x, yPos, cw * 0.92);
              }
            } else {
              // Center (ডিফল্ট)
              ctx.textAlign = 'center';
              ctx.fillText(subText, line.x, yPos, cw * 0.92);
            }
          });

          line.width = boundW;
          line.height = textLines.length * lineGap;

          ctx.restore();
        });

        // [৮] ফুটনোট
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
          badgeLines.forEach(l => {
            const m = ctx.measureText(l);
            if (m.width > maxWidth) maxWidth = m.width;
          });

          card.badge.width = maxWidth;
          card.badge.height = (card.badge.fontSize * badgeLines.length) + (badgeLineGap * (badgeLines.length - 1));

          let drawY = card.badge.y;
          badgeLines.forEach(l => {
            ctx.fillText(l, card.badge.x, drawY);
            drawY += (card.badge.fontSize + badgeLineGap);
          });
          ctx.restore();
        }

        // [৯] তারিখ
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

        // [১০] বিজ্ঞাপন ব্যানার স্ট্রিপ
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

      watch(card, () => renderCanvas(), { deep: true });

      // ==========================================
      // ৭. ক্যানভাস ড্র্যাগ অ্যান্ড ড্রপ ইঞ্জিন
      // ==========================================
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

        // ১. স্টিকার ড্র্যাগ
        if (card.sticker.show && coords.x >= card.sticker.x && coords.x <= card.sticker.x + card.sticker.width &&
            coords.y >= card.sticker.y && coords.y <= card.sticker.y + card.sticker.height) {
          card.sticker.isDragging = true;
          card.sticker.customPositioned = true;
          card.sticker.dragStartX = coords.x - card.sticker.x;
          card.sticker.dragStartY = coords.y - card.sticker.y;
          return;
        }

        // ২. ৩টি শিরোনাম ড্র্যাগ (সঠিক বাউন্ডিং বক্স ফিক্স)
        for (let i = 0; i < card.lines.length; i++) {
          const line = card.lines[i];
          if (!line.text) continue;

          const halfW = (line.width || 300) / 2;
          const textH = line.height || line.fontSize || 50;

          // X অক্ষের রেঞ্জ: লেখার কেন্দ্র থেকে বামে ও ডানে
          const minX = line.x - halfW - 20;
          const maxX = line.x + halfW + 20;

          // Y অক্ষের রেঞ্জ: Canvas-এ টেক্সট বেসলাইন অনুযায়ী লেখা line.y থেকে উপরের দিকে ওঠে
          // এবং মাল্টি-লাইনের ক্ষেত্রে নিচের দিকে ছড়ায়
          const minY = line.y - line.fontSize - 15;
          const maxY = line.y + textH + 15;

          if (coords.x >= minX && coords.x <= maxX && coords.y >= minY && coords.y <= maxY) {
            line.isDragging = true;
            line.customPositioned = true;
            line.dragStartX = coords.x - line.x;
            line.dragStartY = coords.y - line.y;
            return; // শিরোনাম পাওয়া গেলে ব্যাকগ্রাউন্ড বা অন্য কিছু ধরবে না
          }
        }

        // ৩. ফুটনোট
        if (card.badge.show && coords.x >= card.badge.x - 10 && coords.x <= card.badge.x + card.badge.width + 10 &&
            coords.y >= card.badge.y - 25 && coords.y <= card.badge.y + card.badge.height + 10) {
          card.badge.isDragging = true;
          card.badge.customPositioned = true;
          card.badge.dragStartX = coords.x - card.badge.x;
          card.badge.dragStartY = coords.y - card.badge.y;
          return;
        }

        // ৪. তারিখ
        if (card.date.show && coords.x >= card.date.x - card.date.width - 20 && coords.x <= card.date.x + 20 &&
            coords.y >= card.date.y - card.date.height - 15 && coords.y <= card.date.y + 15) {
          card.date.isDragging = true;
          card.date.customPositioned = true;
          card.date.dragStartX = coords.x - card.date.x;
          card.date.dragStartY = coords.y - card.date.y;
          return;
        }

        // ৫. অতিরিক্ত কাস্টম ইমেজ লেয়ার ড্র্যাগ (উপরের লেয়ার অগ্রাধিকার পাবে)
        for (let i = card.customLayers.length - 1; i >= 0; i--) {
          const layer = card.customLayers[i];
          if (!layer.visible || !layer.instance) continue;

          const finalW = layer.freeTransform ? layer.customWidth : (layer.baseWidth * layer.scale);
          const finalH = layer.freeTransform ? layer.customHeight : (layer.baseHeight * layer.scale);

          if (coords.x >= layer.x && coords.x <= layer.x + finalW &&
              coords.y >= layer.y && coords.y <= layer.y + finalH) {
            layer.isDragging = true;
            layer.dragStartX = coords.x - layer.x;
            layer.dragStartY = coords.y - layer.y;
            return;
          }
        }

        // ৬. চ্যানেল লোগো ড্র্যাগ
        const logoLayer = card.fixedLayers.find(l => l.id === 'logo');
        if (logoLayer && logoLayer.visible && logoLayer.instance) {
          const w = logoLayer.baseWidth * logoLayer.scale;
          const h = logoLayer.baseHeight * logoLayer.scale;
          if (coords.x >= logoLayer.x && coords.x <= logoLayer.x + w &&
              coords.y >= logoLayer.y && coords.y <= logoLayer.y + h) {
            logoLayer.isDragging = true;
            logoLayer.dragStartX = coords.x - logoLayer.x;
            logoLayer.dragStartY = coords.y - logoLayer.y;
            return;
          }
        }

        // ৭. ওয়াটারমার্ক ড্র্যাগ
        const wmLayer = card.fixedLayers.find(l => l.id === 'watermark');
        if (wmLayer && wmLayer.visible && wmLayer.instance) {
          const w = wmLayer.baseWidth * wmLayer.scale;
          const h = wmLayer.baseHeight * wmLayer.scale;
          if (coords.x >= wmLayer.x && coords.x <= wmLayer.x + w &&
              coords.y >= wmLayer.y && coords.y <= wmLayer.y + h) {
            wmLayer.isDragging = true;
            wmLayer.dragStartX = coords.x - wmLayer.x;
            wmLayer.dragStartY = coords.y - wmLayer.y;
            return;
          }
        }

        // ৮. মূল ব্যাকগ্রাউন্ড ফটো ড্র্যাগ
        const bgLayer = card.fixedLayers.find(l => l.id === 'main_bg');
        if (bgLayer && bgLayer.visible && bgLayer.instance) {
          bgLayer.isDragging = true;
          bgLayer.dragStartX = coords.x - bgLayer.x;
          bgLayer.dragStartY = coords.y - bgLayer.y;
        }
      };

      const moveDrag = (e) => {
        const isAnyDragging = card.badge.isDragging || card.date.isDragging || 
                              card.sticker.isDragging || card.lines.some(l => l.isDragging) ||
                              card.fixedLayers.some(l => l.isDragging) ||
                              card.customLayers.some(l => l.isDragging);
        if (!isAnyDragging) return;

        if (e.cancelable) e.preventDefault();
        const coords = getCanvasCoordinates(e);

        if (card.sticker.isDragging) {
          card.sticker.x = coords.x - card.sticker.dragStartX;
          card.sticker.y = coords.y - card.sticker.dragStartY;
        } else if (card.badge.isDragging) {
          card.badge.x = coords.x - card.badge.dragStartX;
          card.badge.y = coords.y - card.badge.dragStartY;
        } else if (card.date.isDragging) {
          card.date.x = coords.x - card.date.dragStartX;
          card.date.y = coords.y - card.date.dragStartY;
        } else {
          card.lines.forEach(line => {
            if (line.isDragging) {
              line.x = coords.x - line.dragStartX;
              line.y = coords.y - line.dragStartY;
            }
          });

          card.fixedLayers.forEach(layer => {
            if (layer.isDragging) {
              layer.x = coords.x - layer.dragStartX;
              layer.y = coords.y - layer.dragStartY;
            }
          });

          card.customLayers.forEach(layer => {
            if (layer.isDragging) {
              layer.x = coords.x - layer.dragStartX;
              layer.y = coords.y - layer.dragStartY;
            }
          });
        }
        renderCanvas();
      };

      const stopDrag = () => {
        card.lines.forEach(l => l.isDragging = false);
        card.fixedLayers.forEach(l => l.isDragging = false);
        card.customLayers.forEach(l => l.isDragging = false);
        card.sticker.isDragging = false;
        card.badge.isDragging = false;
        card.date.isDragging = false;
      };

      const handleWheelZoom = (e) => {
        const bgLayer = card.fixedLayers.find(l => l.id === 'main_bg');
        if (!bgLayer || !bgLayer.instance) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.05 : -0.05;
        bgLayer.scale = Math.min(Math.max(0.4, bgLayer.scale + delta), 4.0);
      };

      // ==========================================
      // ৮. এক্সপোর্ট ও ডাউনলোড
      // ==========================================
      const downloadCard = () => {
        const canvas = canvasRef.value;
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `news_photocard_${Date.now()}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 1.0);
        link.click();
      };

      onMounted(() => {
        checkSavedLicense();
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
        isLicensed,
        licenseInputKey,
        isVerifying,
        licenseMsg,
        licenseMsgColor,
        validateLicense,

        currentTab,
        canvasRef,
        isHeadlinesOpen,
        card,
        fixedLayers,
        customLayers,
        draggingLayerId,

        setCanvasResolution,
        resetPositions,
        handleOverlayPositionChange,
        resetMainBgPosition,

        addNewImageLayer,
        deleteLayer,
        moveCustomLayer,
        handleDragStart,
        handleDragOver,
        handleDrop,
        handleDragEnd,
        resetLayerTransform,
        handleLayerFileUpload,

        startDrag,
        handleWheelZoom,
        downloadCard
      };
    }
  }).mount('#app');

})();
import { PageData } from '../types';

/**
 * Generates sample high-resolution document pages with realistic layout,
 * headers, text, structured data tables, and statistical charts on HTML5 canvases.
 */
export function generateSampleDocument(): PageData[] {
  const pages: PageData[] = [];

  // Page 1: Financial & Business Report
  {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d')!;

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Decorative header band
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, 120);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText('INFORME TRIMESTRAL DE RENDIMIENTO FINANCIERO', 60, 72);

    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('División de Estrategia y Operaciones Globales • Q4 2024 / Q1 2025', 60, 102);

    // Section 1: Introduction text
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('1. Resumen Ejecutivo y Metas Comerciales', 60, 180);

    ctx.font = 'normal 18px system-ui, sans-serif';
    ctx.fillStyle = '#334155';
    const introText = [
      'Durante el último ejercicio fiscal, la organización registró un crecimiento consolidado en ingresos del 24.5%',
      'en comparación con el período anterior. La aceleración se atribuye principalmente a la adopción de servicios cloud,',
      'la optimización de la cadena de valor y la expansión en mercados emergentes de la región.',
      'A continuación se detallan las métricas de ingresos trimestrales y el desglose presupuestario por departamento.'
    ];
    introText.forEach((line, i) => {
      ctx.fillText(line, 60, 220 + i * 28);
    });

    // Draw Chart Area (Bar Chart of Revenue)
    const chartY = 360;
    ctx.fillStyle = '#f1f5f9';
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(60, chartY, 1080, 420, 12);
      ctx.fill();
    } else {
      ctx.fillRect(60, chartY, 1080, 420);
    }
    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Figura 1: Evolución de Ingresos y Margen Operativo (Millones USD)', 90, chartY + 45);

    // Chart grid and bars
    const quarters = ['Q1 2024', 'Q2 2024', 'Q3 2024', 'Q4 2024', 'Q1 2025 (Est.)'];
    const revenues = [45.2, 58.6, 72.4, 89.1, 95.0];
    const profits = [12.1, 16.8, 22.5, 31.4, 34.2];

    const barBaseY = chartY + 330;
    const maxVal = 100;

    // Y Axis lines
    for (let v = 0; v <= 100; v += 25) {
      const yLine = barBaseY - (v / maxVal) * 220;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(140, yLine);
      ctx.lineTo(1080, yLine);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`$${v}M`, 130, yLine + 4);
    }
    ctx.textAlign = 'left';

    quarters.forEach((q, idx) => {
      const groupX = 180 + idx * 180;
      const hRev = (revenues[idx] / maxVal) * 220;
      const hProf = (profits[idx] / maxVal) * 220;

      // Revenue bar
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(groupX, barBaseY - hRev, 45, hRev);

      // Profit bar
      ctx.fillStyle = '#10b981';
      ctx.fillRect(groupX + 50, barBaseY - hProf, 45, hProf);

      // Labels
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(q, groupX + 5, barBaseY + 28);

      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#1e40af';
      ctx.fillText(`$${revenues[idx]}`, groupX + 2, barBaseY - hRev - 8);

      ctx.fillStyle = '#065f46';
      ctx.fillText(`$${profits[idx]}`, groupX + 52, barBaseY - hProf - 8);
    });

    // Chart legend
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(780, chartY + 30, 16, 16);
    ctx.fillStyle = '#1e293b';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Ingresos Totales', 805, chartY + 43);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(940, chartY + 30, 16, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fillText('Margen Neto', 965, chartY + 43);

    // Section 2: Table Section
    const tableY = 820;
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('2. Desglose Financiero por Unidad de Negocio', 60, tableY);

    ctx.font = 'normal 16px system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('La siguiente tabla consolida las métricas clave de facturación, costos operativos y margen neto por área.', 60, tableY + 30);

    // Table drawing
    const tTop = tableY + 60;
    const cols = [
      { name: 'Unidad de Negocio', w: 320 },
      { name: 'Facturación ($M)', w: 220 },
      { name: 'Costos Op. ($M)', w: 220 },
      { name: 'Margen (%)', w: 160 },
      { name: 'Crecimiento', w: 160 }
    ];

    const rows = [
      ['Servicios Cloud & IA', '$42.5 M', '$18.2 M', '57.2%', '+38.4%'],
      ['Ciberseguridad y Redes', '$24.8 M', '$11.4 M', '54.0%', '+19.2%'],
      ['Consultoría Empresarial', '$18.3 M', '$12.1 M', '33.8%', '+8.5%'],
      ['Licenciamiento de Software', '$15.6 M', '$4.2 M', '73.0%', '+14.1%'],
      ['TOTAL CONSOLIDADO', '$101.2 M', '$45.9 M', '54.6%', '+24.5%']
    ];

    // Table header
    let curX = 60;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(60, tTop, 1080, 48);

    cols.forEach(col => {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(col.name, curX + 16, tTop + 30);
      curX += col.w;
    });

    // Rows
    rows.forEach((row, rIdx) => {
      const rY = tTop + 48 + rIdx * 46;
      ctx.fillStyle = rIdx % 2 === 0 ? '#f8fafc' : '#ffffff';
      if (rIdx === rows.length - 1) ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(60, rY, 1080, 46);

      // Border
      ctx.strokeStyle = '#e2e8f0';
      ctx.strokeRect(60, rY, 1080, 46);

      let rx = 60;
      row.forEach((cell, cIdx) => {
        ctx.fillStyle = rIdx === rows.length - 1 ? '#0f172a' : '#334155';
        ctx.font = rIdx === rows.length - 1 || cIdx === 0 ? 'bold 15px system-ui, sans-serif' : '15px system-ui, sans-serif';
        ctx.fillText(cell, rx + 16, rY + 28);
        rx += cols[cIdx].w;
      });
    });

    // Footer text
    ctx.fillStyle = '#64748b';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Confidencial • Documento generado para auditoría interna y planificación estratégica • Página 1', 60, 1540);

    pages.push({
      pageNumber: 1,
      dataUrl: canvas.toDataURL('image/png', 0.95),
      width: canvas.width,
      height: canvas.height,
      crops: [
        {
          id: 'crop_p1_1',
          pageNumber: 1,
          fileName: '01_recorte.png',
          type: 'chart',
          label: 'Gráfico de Ingresos y Margen Operativo',
          box: {
            x: 5,
            y: 22.5,
            width: 90,
            height: 26.25,
          },
          detectedAutomatically: true,
        },
        {
          id: 'crop_p1_2',
          pageNumber: 1,
          fileName: '02_recorte.png',
          type: 'table',
          label: 'Tabla Financiera por Unidad de Negocio',
          box: {
            x: 5,
            y: 54,
            width: 90,
            height: 22,
          },
          detectedAutomatically: true,
        },
      ],
    });
  }

  // Page 2: System Architecture & Workflow
  {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d')!;

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Decorative header
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, 120);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText('DIAGRAMA DE FLUJO Y ARQUITECTURA DE DATOS', 60, 72);

    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Especificación Técnica del Pipeline de Procesamiento Inteligente • Página 2', 60, 102);

    // Intro text
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('3. Pipeline de Ingesta y Extracción Multimodal', 60, 180);

    ctx.font = 'normal 18px system-ui, sans-serif';
    ctx.fillStyle = '#334155';
    const introP2 = [
      'El subsistema de ingesta procesa documentos PDF de alta resolución, desacopla las páginas',
      'en imágenes de alta densidad y analiza automáticamente las zonas visuales críticas (tablas y gráficos).',
      'A continuación se representa el flujo interactivo de procesamiento:'
    ];
    introP2.forEach((line, i) => {
      ctx.fillText(line, 60, 220 + i * 28);
    });

    // Workflow Diagram box
    const flowY = 320;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.fillRect(60, flowY, 1080, 480);
    ctx.strokeRect(60, flowY, 1080, 480);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Diagrama de Flujo: Pipeline de Procesamiento y Síntesis IA', 90, flowY + 45);

    // Draw flowchart boxes
    const steps = [
      { name: 'Carga de PDF', desc: 'Desglose en Páginas PNG', x: 120, y: flowY + 90, color: '#3b82f6' },
      { name: 'Detección Visual', desc: 'Auto-detectar Tablas/Gráficos', x: 440, y: flowY + 90, color: '#8b5cf6' },
      { name: 'Aprobación / Edición', desc: 'Ajuste de Recortes por Usuario', x: 760, y: flowY + 90, color: '#ec4899' },
      { name: 'Recorte & Oclusión', desc: 'Imagen Principal + Recortes', x: 120, y: flowY + 280, color: '#f59e0b' },
      { name: 'Extracción Gemini AI', desc: 'Tablas MD + Mermaid + Texto', x: 440, y: flowY + 280, color: '#10b981' },
      { name: 'Base de Datos Central', desc: 'Repositorio Markdown Unificado', x: 760, y: flowY + 280, color: '#0284c7' },
    ];

    steps.forEach((s) => {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.fillRect(s.x, s.y, 260, 110);
      ctx.strokeRect(s.x, s.y, 260, 110);

      // Top colored bar
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y, 260, 8);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(s.name, s.x + 16, s.y + 42);

      ctx.fillStyle = '#64748b';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(s.desc, s.x + 16, s.y + 75);
    });

    // Connectors arrows
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    // Arrow 1 to 2
    ctx.beginPath(); ctx.moveTo(380, flowY + 145); ctx.lineTo(440, flowY + 145); ctx.stroke();
    // Arrow 2 to 3
    ctx.beginPath(); ctx.moveTo(700, flowY + 145); ctx.lineTo(760, flowY + 145); ctx.stroke();
    // Arrow 3 down to 4
    ctx.beginPath(); ctx.moveTo(890, flowY + 200); ctx.lineTo(890, flowY + 240); ctx.lineTo(250, flowY + 240); ctx.lineTo(250, flowY + 280); ctx.stroke();
    // Arrow 4 to 5
    ctx.beginPath(); ctx.moveTo(380, flowY + 335); ctx.lineTo(440, flowY + 335); ctx.stroke();
    // Arrow 5 to 6
    ctx.beginPath(); ctx.moveTo(700, flowY + 335); ctx.lineTo(760, flowY + 335); ctx.stroke();

    // Section 4: Specifications table
    const specY = 840;
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('4. Especificaciones del Modelo de Inteligencia Artificial', 60, specY);

    const specTableY = specY + 40;
    const specCols = [{ name: 'Parámetro', w: 320 }, { name: 'Configuración', w: 380 }, { name: 'Propósito', w: 380 }];
    const specRows = [
      ['Motor Multimodal', 'Gemini 3.7 Flash', 'Extracción y razonamiento visual ultrarrápido'],
      ['Sintaxis Gráfica', 'Mermaid Syntax', 'Representación nativa de diagramas y flujos'],
      ['Estructura Tabular', 'GitHub Flavored Markdown', 'Tablas de datos listas para ingesta en BD'],
      ['Resolución de Ingesta', 'DPI 300 / 2x Viewport', 'Máxima legibilidad tipográfica y de símbolos']
    ];

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(60, specTableY, 1080, 44);
    let sx = 60;
    specCols.forEach(c => {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(c.name, sx + 16, specTableY + 28);
      sx += c.w;
    });

    specRows.forEach((r, idx) => {
      const ry = specTableY + 44 + idx * 44;
      ctx.fillStyle = idx % 2 === 0 ? '#f8fafc' : '#ffffff';
      ctx.fillRect(60, ry, 1080, 44);
      ctx.strokeStyle = '#e2e8f0';
      ctx.strokeRect(60, ry, 1080, 44);

      let rx = 60;
      r.forEach((cell, ci) => {
        ctx.fillStyle = ci === 0 ? '#0f172a' : '#334155';
        ctx.font = ci === 0 ? 'bold 14px system-ui, sans-serif' : '14px system-ui, sans-serif';
        ctx.fillText(cell, rx + 16, ry + 27);
        rx += specCols[ci].w;
      });
    });

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Confidencial • Documento técnico para base de datos centralizada • Página 2', 60, 1540);

    pages.push({
      pageNumber: 2,
      dataUrl: canvas.toDataURL('image/png', 0.95),
      width: canvas.width,
      height: canvas.height,
      crops: [
        {
          id: 'crop_p2_1',
          pageNumber: 2,
          fileName: '01_recorte.png',
          type: 'chart',
          label: 'Diagrama de Flujo del Pipeline',
          box: {
            x: 5,
            y: 20,
            width: 90,
            height: 30,
          },
          detectedAutomatically: true,
        },
        {
          id: 'crop_p2_2',
          pageNumber: 2,
          fileName: '02_recorte.png',
          type: 'table',
          label: 'Tabla de Especificaciones de IA',
          box: {
            x: 5,
            y: 55,
            width: 90,
            height: 18,
          },
          detectedAutomatically: true,
        },
      ],
    });
  }

  return pages;
}

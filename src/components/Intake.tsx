import React, { useRef, useState } from 'react';
import { AlertTriangle, FileUp, RefreshCw } from 'lucide-react';
import { convertPdfToImages } from '../utils/pdfHelper';
import { generateSampleDocument } from '../utils/sampleDocGenerator';
import { DocumentState } from '../types';

interface IntakeProps {
  onDocumentLoaded: (doc: DocumentState) => void;
}

const SHEET = '#ffffff';
const SHEET_LINE = '#c3c7cb';
const SHEET_BLOCK = '#dde1e5';
const SHEET_EDGE = '#8d949b';

/** One station of the mechanism diagram: a sheet at `x`. */
const Sheet: React.FC<{ x: number; children?: React.ReactNode }> = ({ x, children }) => (
  <g>
    <rect x={x} y={4} width={56} height={72} fill={SHEET} stroke={SHEET_EDGE} strokeWidth={0.75} />
    <path
      d={`M${x + 6} 14h44M${x + 6} 19h44M${x + 6} 24h30`}
      stroke={SHEET_LINE}
      strokeWidth={1.4}
      strokeLinecap="square"
    />
    {children}
    <path
      d={`M${x + 6} 64h44M${x + 6} 69h26`}
      stroke={SHEET_LINE}
      strokeWidth={1.4}
      strokeLinecap="square"
    />
  </g>
);

const Arrow: React.FC<{ x: number }> = ({ x }) => (
  <g stroke="var(--line-strong)" strokeWidth={1} fill="none">
    <path d={`M${x} 40h22`} />
    <path d={`M${x + 18} 36l4 4-4 4`} strokeLinecap="square" />
  </g>
);

const Caption: React.FC<{ x: number; children: string }> = ({ x, children }) => (
  <text
    x={x + 28}
    y={92}
    textAnchor="middle"
    fill="var(--ink-3)"
    fontFamily="var(--mono)"
    fontSize={7}
    letterSpacing="1.2"
  >
    {children}
  </text>
);

/** The mechanism, drawn once. Not a claim — a description of what happens. */
const Mechanism: React.FC = () => (
  <svg viewBox="0 0 426 100" className="h-auto w-full max-w-[26rem]" role="img"
       aria-label="La página se marca en regiones, las regiones se ocluyen y se recortan, y el conjunto vuelve como Markdown.">
    <Sheet x={14}>
      <rect x={20} y={34} width={44} height={22} fill={SHEET_BLOCK} />
    </Sheet>
    <Arrow x={78} />

    <Sheet x={128}>
      <rect x={134} y={34} width={44} height={22} fill={SHEET_BLOCK} />
      <path
        d="M134 34h9M134 34v7M178 34h-9M178 34v7M134 56h9M134 56v-7M178 56h-9M178 56v-7"
        stroke="var(--lamp)"
        strokeWidth={1.6}
      />
    </Sheet>
    <Arrow x={192} />

    <Sheet x={242}>
      <rect x={248} y={34} width={44} height={22} fill={SHEET} stroke="var(--lamp)" strokeDasharray="2 2" strokeWidth={0.9} />
      <text x={270} y={48} textAnchor="middle" fill={SHEET_EDGE} fontFamily="var(--mono)" fontSize={7}>
        01.png
      </text>
      <rect x={286} y={58} width={28} height={18} fill={SHEET_BLOCK} stroke="var(--lamp)" strokeWidth={1} />
    </Sheet>
    <Arrow x={320} />

    <Sheet x={356}>
      <g stroke={SHEET_EDGE} strokeWidth={0.75} fill="none">
        <rect x={362} y={32} width={44} height={24} />
        <path d="M362 40h44M362 48h44M377 32v24M392 32v24" />
      </g>
      <rect x={362} y={32} width={44} height={8} fill={SHEET_BLOCK} />
    </Sheet>

    <Caption x={14}>PÁGINA</Caption>
    <Caption x={128}>REGIONES</Caption>
    <Caption x={242}>OCLUSIÓN</Caption>
    <Caption x={356}>MARKDOWN</Caption>
  </svg>
);

/**
 * La barra de carga no retrocede. Antes la lectura del archivo llenaba la barra
 * entera y el rasterizado la reiniciaba en la página 1, que se leía como un
 * salto atrás; ahora la lectura ocupa el primer tramo y el resto es el rasterizado.
 */
const READ_SHARE = 0.12;

function barRatio(progress: { current: number; total: number; phase: 'read' | 'raster' }): number {
  const done = progress.total > 0 ? Math.min(1, progress.current / progress.total) : 0;
  return progress.phase === 'read' ? done * READ_SHARE : READ_SHARE + done * (1 - READ_SHARE);
}

export const Intake: React.FC<IntakeProps> = ({ onDocumentLoaded }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState('');
  const [progress, setProgress] = useState<{ current: number; total: number; phase: 'read' | 'raster' } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file) return;
    setError(null);
    setIsLoading(true);

    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        setStep('Separando las páginas del PDF y rasterizándolas…');
        // Rasterizar un manual largo lleva su tiempo: se informa el avance de
        // la lectura primero y después página a página, porque el silencio
        // durante la apertura es indistinguible de un cuelgue.
        const pages = await convertPdfToImages(file, (done, total, phase) => {
          setProgress({ current: done, total, phase: phase === 'read' ? 'read' : 'raster' });
          if (phase === 'read') setStep('Leyendo el PDF…');
          else setStep('Rasterizando las páginas…');
        });

        if (pages.length === 0) {
          throw new Error('El PDF no devolvió ninguna página legible. Prueba con otro archivo.');
        }

        onDocumentLoaded({
          id: `doc_${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          totalPages: pages.length,
          currentPage: 1,
          pages,
          createdAt: new Date().toISOString(),
        });
      } else if (file.type.startsWith('image/')) {
        setStep('Leyendo la imagen del documento…');
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
          reader.readAsDataURL(file);
        });

        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('La imagen está dañada o en un formato no admitido.'));
          image.src = dataUrl;
        });

        onDocumentLoaded({
          id: `doc_${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          totalPages: 1,
          currentPage: 1,
          pages: [
            {
              pageNumber: 1,
              dataUrl,
              width: img.naturalWidth,
              height: img.naturalHeight,
              crops: [],
            },
          ],
          createdAt: new Date().toISOString(),
        });
      } else {
        throw new Error('Formato no admitido. Coloca un PDF, un PNG o un JPG en el banco.');
      }
    } catch (err: any) {
      console.error('Error al cargar el archivo:', err);
      setError(err?.message || 'No se pudo procesar el archivo. Prueba con otro documento.');
    } finally {
      setIsLoading(false);
      setStep('');
      setProgress(null);
    }
  };

  const loadSample = () => {
    setError(null);
    setIsLoading(true);
    setStep('Componiendo el documento de ejemplo…');
    window.setTimeout(() => {
      const pages = generateSampleDocument();
      onDocumentLoaded({
        id: `sample_${Date.now()}`,
        title: 'Ejemplo — Reporte financiero y diagrama de flujo',
        totalPages: pages.length,
        currentPage: 1,
        pages,
        createdAt: new Date().toISOString(),
      });
      setIsLoading(false);
      setStep('');
    }, 500);
  };

  return (
    <div className="stage flex min-h-full flex-col items-center justify-center gap-8 px-5 py-10">
      {/* The empty bench */}
      <div className="w-full max-w-[30rem]">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) handleFile(e.dataTransfer.files[0]);
          }}
          disabled={isLoading}
          data-hot={isDragging ? 'true' : 'false'}
          className="registration relative flex w-full flex-col items-center justify-center gap-3 px-7 py-12 text-center transition-colors"
          style={{
            minHeight: '17rem',
            background: isDragging ? 'var(--lamp-wash)' : 'var(--chassis)',
          }}
        >
          <span className="reg-b" aria-hidden="true" />

          {isLoading ? (
            <>
              <RefreshCw className="anim-spin h-6 w-6" style={{ color: 'var(--lamp)' }} />
              <span className="text-[0.9375rem] font-semibold text-ink">{step}</span>
              {progress ? (
                <>
                  <span className="t-meta text-ink-2 tabular-nums">
                    {progress.phase === 'read'
                      ? `${Math.round((progress.current / progress.total) * 100)} % leído`
                      : `página ${progress.current} de ${progress.total}`}
                  </span>
                  <span
                    className="mt-0.5 block h-0.5 w-44 overflow-hidden"
                    style={{ background: 'var(--line)' }}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={progress.total}
                    aria-valuenow={progress.current}
                  >
                    <span
                      className="block h-full transition-[width] duration-300"
                      style={{
                        width: `${(barRatio(progress) * 100).toFixed(1)}%`,
                        background: 'var(--lamp)',
                      }}
                    />
                  </span>
                </>
              ) : (
                <span className="t-meta text-ink-3">todo ocurre en tu navegador</span>
              )}
            </>
          ) : (
            <>
              <FileUp className="h-7 w-7" style={{ color: isDragging ? 'var(--lamp)' : 'var(--ink-3)' }} />
              <span className="text-lg leading-tight font-semibold tracking-tight text-ink">
                Coloca un documento en el banco
              </span>
              <span className="max-w-[22rem] text-[0.8125rem] text-ink-2">
                Arrástralo aquí o haz clic para elegirlo. Se separa en páginas, sus tablas, gráficos y figuras
                se reconocen solas, y vuelve como Markdown estructurado.
              </span>
              <span className="t-label mt-1">PDF · PNG · JPG</span>
            </>
          )}

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleFile(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </button>

        {error && (
          <p
            role="alert"
            className="anim-in mt-3 flex items-start gap-2 px-1 text-[0.8125rem]"
            style={{ color: 'var(--bad)' }}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <div className="mt-4 flex items-center justify-center">
          <button className="btn" onClick={loadSample} disabled={isLoading}>
            Probar con un documento de ejemplo
          </button>
        </div>
      </div>

      {/* The mechanism */}
      <div className="flex w-full max-w-[30rem] flex-col items-center gap-3 border-t border-line pt-7">
        <Mechanism />
        <p className="max-w-[26rem] text-center text-[0.8125rem] leading-relaxed text-ink-3">
          Cada región marcada se recorta en alta resolución y se borra de la página, dejando en su sitio el
          nombre del recorte. El modelo lee la página ocluida y los recortes por separado, nunca las dos cosas
          en la misma imagen.
        </p>
        <p className="t-meta text-ink-4">
          gemini-3.7-flash · el recorte y la oclusión ocurren en tu navegador
        </p>
      </div>
    </div>
  );
};

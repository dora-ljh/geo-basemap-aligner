/**
 * 命令式核心：通用底图对齐 geo 调试器，纯 DOM + echarts，**不依赖 React**。
 * React 组件 <GeoAligner> 内部 new 本类来复用同一套逻辑。
 *
 * @example
 * const aligner = new GeoBasemapAligner('#app', {
 *   baseImage: '/world.jpg',
 *   geojson: worldGeoJson,
 *   lang: 'en',
 *   onChange: (p) => console.log(p),
 * });
 * aligner.update({ overlayColor: '#39f' });
 * aligner.getParams();
 * aligner.destroy();
 */
import {
  PROJ_KINDS, PROJ_LABELS, PROJ_LABELS_EN, type ProjKind,
} from './projections';
import { createGeoLayer, type GeoLayer } from './geoLayer';
import type { AlignParams, GeoAlignerProps, Lang } from './types';

export type GeoBasemapAlignerOptions = GeoAlignerProps;

const DEFAULTS: AlignParams = {
  projection: 'equirectangular', center: [-0.5, -0.34], zoom: 1.24, rotate: 0, stretchX: 1, stretchY: 1,
};

const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Geo Basemap Aligner',
    basemap: 'Basemap',
    geojson: 'GeoJSON',
    file: 'File…',
    url: 'Image URL',
    geojsonUrl: 'GeoJSON URL',
    fit: 'Fit',
    size: 'Size',
    globalFit: 'Global fit',
    load: 'Load',
    drop: 'Drop image to set as basemap',
    projection: 'Projection',
    lon: 'Lon',
    lat: 'Lat',
    zoom: 'Zoom',
    rotate: 'Rotate',
    stretchX: 'Stretch X',
    stretchY: 'Stretch Y',
    fill: 'Fill α',
    copy: 'Copy params',
    copied: 'Copied',
    reset: 'Reset config',
  },
  zh: {
    title: '底图对齐调试器',
    basemap: '底图',
    geojson: 'GeoJSON',
    file: '文件…',
    url: '图片 URL',
    geojsonUrl: 'GeoJSON URL',
    fit: '适配',
    size: '尺寸',
    globalFit: '全局自适应',
    load: '载入',
    drop: '松开以加载为底图',
    projection: '投影',
    lon: '经度',
    lat: '纬度',
    zoom: '缩放',
    rotate: '旋转',
    stretchX: '左右拉伸',
    stretchY: '上下拉伸',
    fill: '填充α',
    copy: '复制参数',
    copied: '已复制',
    reset: '重置配置',
  },
};

interface FieldCfg {
  key: 'lng' | 'lat' | 'zoom' | 'rotate' | 'stretchX' | 'stretchY' | 'opacity';
  labelKey: string;
  min: number; max: number; step: number; dec: number;
  /** −/＋ 按钮每次步进量（比滑块 step 大些，便于点按微调） */
  btnStep: number;
}

interface AlignerState {
  proj: ProjKind;
  lng: number;
  lat: number;
  zoom: number;
  rotate: number;
  stretchX: number;
  stretchY: number;
  opacity: number;
}
const FIELDS: FieldCfg[] = [
  {
    key: 'lng', labelKey: 'lon', min: -180, max: 180, step: 0.1, dec: 2, btnStep: 0.5,
  },
  {
    key: 'lat', labelKey: 'lat', min: -90, max: 90, step: 0.1, dec: 2, btnStep: 0.5,
  },
  {
    key: 'zoom', labelKey: 'zoom', min: 0.1, max: 30, step: 0.01, dec: 3, btnStep: 0.02,
  },
  {
    key: 'rotate', labelKey: 'rotate', min: -180, max: 180, step: 0.5, dec: 1, btnStep: 1,
  },
  {
    key: 'stretchX', labelKey: 'stretchX', min: 0.2, max: 3, step: 0.01, dec: 2, btnStep: 0.05,
  },
  {
    key: 'stretchY', labelKey: 'stretchY', min: 0.2, max: 3, step: 0.01, dec: 2, btnStep: 0.05,
  },
  {
    key: 'opacity', labelKey: 'fill', min: 0, max: 1, step: 0.05, dec: 2, btnStep: 0.05,
  },
];

const num = (s: string, d = 0) => {
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : d;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** geojson 所有坐标的 bbox 中心 [lon,lat]，加载新数据后把视图居中过去用。 */
function geojsonCenter(geo: GeoJSON.GeoJSON): [number, number] | null {
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity; let found = false;
  const visit = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [x, y] = c as number[];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      found = true;
    } else if (Array.isArray(c)) {
      for (const k of c) visit(k);
    }
  };
  const features = (geo as { features?: Array<{ geometry?: { coordinates?: unknown } }> }).features ?? [];
  for (const f of features) {
    if (f.geometry?.coordinates) visit(f.geometry.coordinates);
  }
  return found ? [(minX + maxX) / 2, (minY + maxY) / 2] : null;
}

type Style = Partial<CSSStyleDeclaration>;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, style?: Style, text?: string) {
  const node = document.createElement(tag);
  if (style) Object.assign(node.style, style);
  if (text != null) node.textContent = text;
  return node;
}

export class GeoBasemapAligner {
  private opts: GeoBasemapAlignerOptions;

  private overlayColor: string;

  private lang: Lang;

  private state: AlignerState;

  private initialState: AlignerState;

  private lastParams: AlignParams;

  private layer: GeoLayer;

  /** 外层 viewport（传入容器）：裁剪框 + 全局缩放参照；面板挂这里不缩放/不滚动 */
  private root!: HTMLElement;

  /** 滚动层：globalFit 关且舞台超出时出滚动条；开时 hidden（用缩放） */
  private scroller!: HTMLElement;

  /** 内层舞台（底图 + geo 叠加层）：尺寸可设大，开全局自适应时整体 transform:scale */
  private stage!: HTMLElement;

  private globalFit = false;

  private rootRO?: ResizeObserver;

  private gfCheck!: HTMLInputElement;

  private img: HTMLImageElement;

  private host: HTMLDivElement;

  private panel!: HTMLDivElement;

  private dropOverlay!: HTMLDivElement;

  private drag = { dx: 0, dy: 0, active: false };

  // i18n 文本节点：{ node, key } —— 切换语言时按 key 重写 textContent
  private texts: Array<{ node: HTMLElement; key: string; attr?: 'placeholder' }> = [];

  private fields = {} as Record<FieldCfg['key'], {
    range: HTMLInputElement; number: HTMLInputElement; minus: HTMLButtonElement; plus: HTMLButtonElement;
  }>;

  private projSelect!: HTMLSelectElement;

  private titleEl!: HTMLElement;

  private langBtn!: HTMLButtonElement;

  private copyBtn!: HTMLButtonElement;

  private resetBtn!: HTMLButtonElement;

  private paramsEl!: HTMLElement;

  private urlInput!: HTMLInputElement;

  private geoUrlInput!: HTMLInputElement;

  private wInput!: HTMLInputElement;

  private hInput!: HTMLInputElement;

  constructor(container: HTMLElement | string, options: GeoBasemapAlignerOptions) {
    const root = typeof container === 'string'
      ? document.querySelector<HTMLElement>(container)
      : container;
    if (!root) throw new Error(`GeoBasemapAligner: container not found: ${String(container)}`);

    this.opts = options;
    this.overlayColor = options.overlayColor ?? '#ff2d55';
    this.lang = options.lang ?? 'zh';
    const init0 = { ...DEFAULTS, ...options.initial };
    this.state = {
      proj: init0.projection,
      lng: init0.center[0],
      lat: init0.center[1],
      zoom: init0.zoom,
      rotate: init0.rotate,
      stretchX: init0.stretchX,
      stretchY: init0.stretchY,
      opacity: options.overlayOpacity ?? 0.3,
    };
    this.initialState = { ...this.state };
    this.lastParams = this.params();

    this.globalFit = options.globalFit ?? false;

    // 外层 viewport（传入容器）：裁剪 + 全局缩放参照；面板挂这里、不参与缩放
    this.root = root;
    if (options.className) this.root.className = options.className;
    Object.assign(this.root.style, {
      position: 'relative',
      width: options.width != null ? `${options.width}px` : '100%',
      height: options.height != null ? `${options.height}px` : '100%',
      overflow: 'hidden',
      background: '#0c0f12',
    } as Style);
    if (options.style) Object.assign(this.root.style, options.style as Style);

    // 滚动层：globalFit 关 + 舞台超出 viewport 时出滚动条可滚；开时 hidden（改用缩放）
    this.scroller = el('div', {
      position: 'absolute',
      inset: '0',
      overflow: this.globalFit ? 'hidden' : 'auto',
    });

    // 内层舞台（底图 + geo 叠加层）：Size 可设大；in-flow 块，超出 → scroller 出滚动条
    this.stage = el('div', {
      position: 'relative',
      width: '100%',
      height: '100%',
      transformOrigin: '0 0',
    });

    // 底图
    this.img = el('img', {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      objectFit: options.baseImageFit ?? 'fill',
      pointerEvents: 'none',
      userSelect: 'none',
      display: options.baseImage ? 'block' : 'none',
    });
    this.img.draggable = false;
    // 换图后若只设了一边尺寸，按新图宽高比重算另一边
    this.img.addEventListener('load', () => this.applySize());
    if (options.baseImageStyle) Object.assign(this.img.style, options.baseImageStyle as Style);
    if (options.baseImage) this.img.src = options.baseImage;
    this.stage.appendChild(this.img);

    // echarts host
    this.host = el('div', { position: 'absolute', inset: '0' });
    this.stage.appendChild(this.host);

    this.scroller.appendChild(this.stage);
    this.root.appendChild(this.scroller);
    // 面板 + 拖拽提示挂 root（不随舞台缩放/滚动）
    this.root.appendChild(this.buildPanel());

    // 拖拽载图（整个 viewport）
    this.root.addEventListener('dragover', (e) => { e.preventDefault(); this.dropOverlay.style.display = 'flex'; });
    this.root.addEventListener('dragleave', () => { this.dropOverlay.style.display = 'none'; });
    this.root.addEventListener('drop', (e) => {
      e.preventDefault();
      this.dropOverlay.style.display = 'none';
      this.loadFile(e.dataTransfer?.files?.[0] ?? null);
    });

    // viewport 尺寸变化时重算全局缩放
    this.rootRO = new ResizeObserver(() => this.fitGlobal());
    this.rootRO.observe(this.root);

    // echarts 层
    this.layer = createGeoLayer(this.host, {
      mapName: options.mapName ?? 'aligner-map',
      overlayColor: this.overlayColor,
      onRoam: (lonlat, zoom) => this.onRoam(lonlat, zoom),
    });
    this.layer.setMap(options.geojson);
    this.applyAll(false);
    this.retext();
    this.applySize();
  }

  /** 全局自适应：开启时把舞台 transform:scale 缩放并居中到 viewport 内（完整可见）；面板不受影响。 */
  private fitGlobal() {
    // 关：舞台原始大小，超出由 scroller 出滚动条；开：缩放进 viewport，scroller 不滚
    this.scroller.style.overflow = this.globalFit ? 'hidden' : 'auto';
    if (!this.globalFit) {
      this.stage.style.transform = 'none';
      return;
    }
    // 归零残留滚动偏移，否则 hidden 下内容会被之前的滚动量顶偏
    this.scroller.scrollLeft = 0;
    this.scroller.scrollTop = 0;
    const rw = this.root.clientWidth;
    const rh = this.root.clientHeight;
    const sw = this.stage.offsetWidth;
    const sh = this.stage.offsetHeight;
    if (!rw || !rh || !sw || !sh) return;
    const scale = Math.min(rw / sw, rh / sh, 1);
    const tx = (rw - sw * scale) / 2;
    const ty = (rh - sh * scale) / 2;
    this.stage.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  }

  private params(): AlignParams {
    const s = this.state;
    return {
      projection: s.proj, center: [s.lng, s.lat], zoom: s.zoom, rotate: s.rotate,
      stretchX: s.stretchX, stretchY: s.stretchY,
    };
  }

  private applyAll(emit: boolean) {
    const p = this.params();
    this.layer.apply(p, this.state.opacity);
    this.lastParams = p;
    this.updateReadout();
    if (emit) this.opts.onChange?.(p);
  }

  private onRoam(lonlat: [number, number], zoom: number) {
    this.state.lng = +lonlat[0].toFixed(2);
    this.state.lat = +lonlat[1].toFixed(2);
    this.state.zoom = +zoom.toFixed(3);
    this.syncInputs(['lng', 'lat', 'zoom']);
    this.lastParams = this.params();
    this.updateReadout();
    this.opts.onChange?.(this.lastParams);
  }

  private syncInputs(keys: FieldCfg['key'][]) {
    for (const cfg of FIELDS) {
      if (!keys.includes(cfg.key)) continue;
      const v = this.state[cfg.key];
      const f = this.fields[cfg.key];
      f.range.value = String(clamp(v, cfg.min, cfg.max));
      f.number.value = String(Number(v.toFixed(cfg.dec)));
    }
  }

  private updateReadout() {
    const s = this.state;
    this.paramsEl.textContent = `{ projection: '${s.proj}', center: [${s.lng}, ${s.lat}], `
      + `zoom: ${s.zoom}, rotate: ${s.rotate}, stretchX: ${s.stretchX}, stretchY: ${s.stretchY} }`;
    this.copyBtn.textContent = STRINGS[this.lang].copy;
    this.copyBtn.style.background = this.overlayColor;
  }

  private loadFile(file: File | null) {
    if (!file || !file.type.startsWith('image/')) return;
    this.setBaseImage(URL.createObjectURL(file));
  }

  private setBaseImage(src: string) {
    this.img.src = src;
    this.img.style.display = 'block';
  }

  /**
   * 应用底图box尺寸：
   * - 只填一边 → 另一边按底图原始宽高比自适应；
   * - 都不填 → 取底图原始像素尺寸（globalFit 开则缩放进可视区，关则配合滚动条看原图）；
   * - 都不填且无底图 → 100%（铺满 viewport）。
   */
  private applySize() {
    if (!this.wInput || !this.hInput) return;
    let width: number | null = this.wInput.value.trim() ? parseFloat(this.wInput.value) : null;
    let height: number | null = this.hInput.value.trim() ? parseFloat(this.hInput.value) : null;
    const { naturalWidth: nw, naturalHeight: nh } = this.img;
    const aspect = nw && nh ? nw / nh : 0;
    if (width != null && height == null && aspect) height = width / aspect;
    else if (height != null && width == null && aspect) width = height * aspect;
    else if (width == null && height == null && nw && nh) {
      width = nw;
      height = nh;
    }
    this.stage.style.width = width != null ? `${Math.round(width)}px` : '100%';
    this.stage.style.height = height != null ? `${Math.round(height)}px` : '100%';
    this.layer.resize();
    this.fitGlobal();
  }

  /** 换 geojson；recenter=true 时把视图居中到新数据并 zoom 复位，便于立刻看到（手动加载时用）。 */
  private setGeojson(geo: GeoJSON.GeoJSON, recenter = false) {
    this.opts.geojson = geo;
    this.layer.setMap(geo);
    if (recenter) {
      const c = geojsonCenter(geo);
      if (c) {
        this.state.lng = Number(c[0].toFixed(2));
        this.state.lat = Number(c[1].toFixed(2));
        this.state.zoom = 1;
        // 新加载的数据可能与构造时的地图相距很远；把其初始可见视图作为新的重置基准，
        // 避免重置后地图仍已注册却被移出画面，看起来像 GeoJSON 消失。
        this.initialState.lng = this.state.lng;
        this.initialState.lat = this.state.lat;
        this.initialState.zoom = this.state.zoom;
        this.syncInputs(['lng', 'lat', 'zoom']);
      }
    }
    this.applyAll(recenter);
  }

  private async loadGeojsonFile(file: File | null) {
    if (!file) return;
    try {
      this.setGeojson(JSON.parse(await file.text()), true);
    } catch (e) {
      console.error('GeoJSON 解析失败', e);
    }
  }

  private loadGeojsonUrl(url: string) {
    if (!url) return;
    fetch(url)
      .then((r) => r.json())
      .then((g: GeoJSON.GeoJSON) => this.setGeojson(g, true))
      .catch((e) => console.error('GeoJSON 加载失败', e));
  }

  // ---- 面板 DOM ----
  private buildPanel(): HTMLDivElement {
    const panel = el('div', {
      position: 'absolute',
      top: '12px',
      right: '12px',
      width: '300px',
      background: '#232527',
      color: '#d8d8d8',
      borderRadius: '6px',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      fontSize: '11px',
      lineHeight: '1.4',
      boxShadow: '0 6px 24px rgba(0,0,0,0.45)',
      overflow: 'hidden',
      userSelect: 'none',
    });
    this.panel = panel;

    // 头部（可拖拽把手）
    const header = el('div', {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '7px 10px',
      background: '#17181a',
      cursor: 'move',
      touchAction: 'none',
    });
    this.titleEl = el('span', { color: '#aab', fontWeight: '600', letterSpacing: '0.3px' });
    this.langBtn = el('button', this.btnStyle({ padding: '2px 7px' })) as HTMLButtonElement;
    this.langBtn.type = 'button';
    this.langBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.langBtn.addEventListener('click', () => this.setLang(this.lang === 'en' ? 'zh' : 'en'));
    header.append(this.titleEl, this.langBtn);
    header.addEventListener('pointerdown', (e) => this.onHeaderDown(e));
    header.addEventListener('pointermove', (e) => this.onHeaderMove(e));
    header.addEventListener('pointerup', (e) => this.onHeaderUp(e));

    const body = el('div', {
      display: 'flex', flexDirection: 'column', gap: '6px', padding: '8px',
    });

    // 底图：文件
    const fileRow = el('div', this.rowStyle());
    fileRow.appendChild(this.label('basemap'));
    const fileBtn = el('label', this.btnStyle({ flex: '1', textAlign: 'center', cursor: 'pointer' }));
    // 文案放独立 span：i18n 刷新只改 span.textContent，避免清掉同级的 file input
    const fileText = el('span');
    this.pushText(fileText, 'file');
    const fileInput = el('input', { display: 'none' }) as HTMLInputElement;
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.addEventListener('change', () => this.loadFile(fileInput.files?.[0] ?? null));
    fileBtn.append(fileText, fileInput);
    fileRow.appendChild(fileBtn);

    // 底图：URL
    const urlRow = el('div', this.rowStyle());
    urlRow.appendChild(this.labelRaw('URL'));
    this.urlInput = el('input', this.fieldStyle({ flex: '1' })) as HTMLInputElement;
    this.texts.push({ node: this.urlInput, key: 'url', attr: 'placeholder' });
    this.urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.urlInput.value) this.setBaseImage(this.urlInput.value);
    });
    const loadBtn = el('button', this.btnStyle()) as HTMLButtonElement;
    loadBtn.type = 'button';
    this.pushText(loadBtn, 'load');
    loadBtn.addEventListener('click', () => { if (this.urlInput.value) this.setBaseImage(this.urlInput.value); });
    urlRow.append(this.urlInput, loadBtn);

    // 底图box尺寸（设舞台宽高，img + 叠加层一起跟随，保持同框对齐；空=100%）
    const sizeRow = el('div', this.rowStyle());
    sizeRow.appendChild(this.label('size'));
    this.wInput = el('input', this.fieldStyle({ flex: '1' })) as HTMLInputElement;
    this.wInput.placeholder = 'W px';
    this.hInput = el('input', this.fieldStyle({ flex: '1' })) as HTMLInputElement;
    this.hInput.placeholder = 'H px';
    const onSize = () => this.applySize();
    this.wInput.addEventListener('blur', onSize);
    this.wInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') onSize(); });
    this.hInput.addEventListener('blur', onSize);
    this.hInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') onSize(); });
    sizeRow.append(this.wInput, this.hInput);

    // 底图适配（object-fit），实时切换
    const fitRow = el('div', this.rowStyle());
    fitRow.appendChild(this.label('fit'));
    const fitSelect = el('select', this.fieldStyle({ flex: '1', cursor: 'pointer' })) as HTMLSelectElement;
    for (const f of ['fill', 'contain', 'cover', 'none', 'scale-down']) {
      const o = el('option') as HTMLOptionElement;
      o.value = f;
      o.textContent = f;
      fitSelect.appendChild(o);
    }
    fitSelect.value = this.img.style.objectFit || 'fill';
    fitSelect.addEventListener('change', () => { this.img.style.objectFit = fitSelect.value; });
    fitRow.appendChild(fitSelect);

    // 全局自适应：整个舞台缩放进 viewport 完整可见（面板不缩放）
    const gfRow = el('div', this.rowStyle());
    gfRow.appendChild(this.label('globalFit'));
    this.gfCheck = el('input', { cursor: 'pointer', accentColor: this.overlayColor }) as HTMLInputElement;
    this.gfCheck.type = 'checkbox';
    this.gfCheck.checked = this.globalFit;
    this.gfCheck.addEventListener('change', () => { this.globalFit = this.gfCheck.checked; this.applySize(); });
    gfRow.appendChild(this.gfCheck);

    // geojson：文件
    const geoFileRow = el('div', this.rowStyle());
    geoFileRow.appendChild(this.label('geojson'));
    const geoBtn = el('label', this.btnStyle({ flex: '1', textAlign: 'center', cursor: 'pointer' }));
    const geoText = el('span');
    this.pushText(geoText, 'file');
    const geoFileInput = el('input', { display: 'none' }) as HTMLInputElement;
    geoFileInput.type = 'file';
    geoFileInput.accept = 'application/json,.json,.geojson';
    geoFileInput.addEventListener('change', () => this.loadGeojsonFile(geoFileInput.files?.[0] ?? null));
    geoBtn.append(geoText, geoFileInput);
    geoFileRow.appendChild(geoBtn);

    // geojson：URL
    const geoUrlRow = el('div', this.rowStyle());
    geoUrlRow.appendChild(this.labelRaw('URL'));
    this.geoUrlInput = el('input', this.fieldStyle({ flex: '1' })) as HTMLInputElement;
    this.texts.push({ node: this.geoUrlInput, key: 'geojsonUrl', attr: 'placeholder' });
    this.geoUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.geoUrlInput.value) this.loadGeojsonUrl(this.geoUrlInput.value);
    });
    const geoLoadBtn = el('button', this.btnStyle()) as HTMLButtonElement;
    geoLoadBtn.type = 'button';
    this.pushText(geoLoadBtn, 'load');
    geoLoadBtn.addEventListener('click', () => { if (this.geoUrlInput.value) this.loadGeojsonUrl(this.geoUrlInput.value); });
    geoUrlRow.append(this.geoUrlInput, geoLoadBtn);

    // 投影下拉
    const projRow = el('div', this.rowStyle());
    projRow.appendChild(this.label('projection'));
    this.projSelect = el('select', this.fieldStyle({ flex: '1', cursor: 'pointer' })) as HTMLSelectElement;
    for (const kind of PROJ_KINDS) {
      const opt = el('option') as HTMLOptionElement;
      opt.value = kind;
      this.projSelect.appendChild(opt);
    }
    this.projSelect.value = this.state.proj;
    this.projSelect.addEventListener('change', () => {
      this.state.proj = this.projSelect.value as ProjKind;
      this.syncProjectionControls();
      this.applyAll(true);
    });
    projRow.appendChild(this.projSelect);

    // 数值滑块行
    const sliderRows = FIELDS.map((cfg) => this.buildSlider(cfg));
    this.syncProjectionControls();

    // 重置 / 复制 + 读数
    const actionRow = el('div', { display: 'flex', gap: '6px', marginTop: '2px' });
    this.resetBtn = el('button', this.btnStyle({ flex: '1', padding: '5px 8px' })) as HTMLButtonElement;
    this.resetBtn.type = 'button';
    this.pushText(this.resetBtn, 'reset');
    this.resetBtn.addEventListener('click', () => this.reset());
    this.copyBtn = el('button', this.btnStyle({
      flex: '1', padding: '5px 8px', background: this.overlayColor, color: '#fff', fontWeight: '600',
    })) as HTMLButtonElement;
    this.copyBtn.type = 'button';
    this.pushText(this.copyBtn, 'copy');
    this.copyBtn.addEventListener('click', () => this.copy());
    actionRow.append(this.resetBtn, this.copyBtn);
    this.paramsEl = el('div', {
      color: '#8a9099', fontSize: '10px', wordBreak: 'break-all', lineHeight: '1.5',
    });

    body.append(fileRow, urlRow, sizeRow, fitRow, gfRow, geoFileRow, geoUrlRow, projRow, ...sliderRows, actionRow, this.paramsEl);

    // 拖拽提示
    this.dropOverlay = el('div', {
      position: 'absolute',
      inset: '0',
      display: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0,0,0,0.45)',
      color: '#fff',
      fontSize: '18px',
      pointerEvents: 'none',
      border: `3px dashed ${this.overlayColor}`,
    });
    this.texts.push({ node: this.dropOverlay, key: 'drop' });
    this.root.appendChild(this.dropOverlay);

    panel.append(header, body);
    return panel;
  }

  private buildSlider(cfg: FieldCfg): HTMLElement {
    const row = el('div', this.rowStyle());
    row.appendChild(this.label(cfg.labelKey));
    const range = el('input', { flex: '1', minWidth: '0', accentColor: this.overlayColor }) as HTMLInputElement;
    range.type = 'range';
    range.min = String(cfg.min);
    range.max = String(cfg.max);
    range.step = String(cfg.step);
    const number = el('input', this.fieldStyle({ width: '46px', flexShrink: '0', textAlign: 'right' })) as HTMLInputElement;
    const setFrom = (v: number) => {
      const cv = Number(clamp(v, cfg.min, cfg.max).toFixed(cfg.dec));
      this.state[cfg.key] = cv;
      range.value = String(cv);
      number.value = String(cv);
      this.applyAll(true);
    };
    range.addEventListener('input', () => setFrom(num(range.value)));
    const commitNum = () => setFrom(num(number.value, this.state[cfg.key]));
    number.addEventListener('blur', commitNum);
    number.addEventListener('keydown', (e) => { if (e.key === 'Enter') commitNum(); });

    // −/＋ 步进按钮（点按微调，比拖拽精确）
    const minus = this.stepBtn('−', () => setFrom(this.state[cfg.key] - cfg.btnStep));
    const plus = this.stepBtn('＋', () => setFrom(this.state[cfg.key] + cfg.btnStep));
    this.fields[cfg.key] = { range, number, minus, plus };

    // 初值
    range.value = String(clamp(this.state[cfg.key], cfg.min, cfg.max));
    number.value = String(Number(this.state[cfg.key].toFixed(cfg.dec)));

    row.append(range, number, minus, plus);
    return row;
  }

  private stepBtn(text: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', this.btnStyle({ padding: '2px 7px', flexShrink: '0' }), text) as HTMLButtonElement;
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  /** 无投影绕过 d3，只有旋转无意义；显示层的 X/Y 拉伸仍保持可用。 */
  private syncProjectionControls() {
    const disabled = this.state.proj === 'none';
    const rotate = this.fields.rotate;
    if (!rotate) return;
    rotate.range.disabled = disabled;
    rotate.number.disabled = disabled;
    rotate.minus.disabled = disabled;
    rotate.plus.disabled = disabled;
  }

  private copy() {
    navigator.clipboard?.writeText(this.paramsEl.textContent ?? '');
    this.copyBtn.textContent = STRINGS[this.lang].copied;
    this.copyBtn.style.background = '#2e7d46';
  }

  private reset() {
    this.state = { ...this.initialState };
    this.projSelect.value = this.state.proj;
    this.syncInputs(FIELDS.map((cfg) => cfg.key));
    this.syncProjectionControls();
    this.applyAll(true);
  }

  // ---- i18n ----
  private setLang(lang: Lang) {
    this.lang = lang;
    this.retext();
  }

  private retext() {
    const t = STRINGS[this.lang];
    this.titleEl.textContent = t.title;
    this.langBtn.textContent = this.lang === 'en' ? '中' : 'EN';
    for (const { node, key, attr } of this.texts) {
      if (attr === 'placeholder') (node as HTMLInputElement).placeholder = t[key];
      else node.textContent = t[key];
    }
    const labels = this.lang === 'zh' ? PROJ_LABELS : PROJ_LABELS_EN;
    Array.from(this.projSelect.options).forEach((opt) => {
      opt.textContent = labels[opt.value as ProjKind];
    });
    this.copyBtn.textContent = t.copy;
  }

  // ---- 面板拖拽 ----
  private onHeaderDown(e: PointerEvent) {
    const p = this.panel.getBoundingClientRect();
    const s = this.root.getBoundingClientRect();
    this.drag = { dx: e.clientX - p.left, dy: e.clientY - p.top, active: true };
    Object.assign(this.panel.style, { left: `${p.left - s.left}px`, top: `${p.top - s.top}px`, right: 'auto' });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  private onHeaderMove(e: PointerEvent) {
    if (!this.drag.active) return;
    const s = this.root.getBoundingClientRect();
    const pw = this.panel.offsetWidth;
    const ph = this.panel.offsetHeight;
    const left = clamp(e.clientX - s.left - this.drag.dx, 0, s.width - pw);
    const top = clamp(e.clientY - s.top - this.drag.dy, 0, s.height - Math.min(ph, 40));
    Object.assign(this.panel.style, { left: `${left}px`, top: `${top}px` });
  }

  private onHeaderUp(e: PointerEvent) {
    this.drag.active = false;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  }

  // ---- 样式与文本辅助 ----
  private rowStyle(): Style {
    return { display: 'flex', alignItems: 'center', gap: '6px' };
  }

  private fieldStyle(extra?: Style): Style {
    return {
      background: '#15171a', border: '1px solid #3a3d42', color: '#d8d8d8', borderRadius: '4px', padding: '2px 5px', fontFamily: 'inherit', fontSize: '11px', minWidth: '0', ...extra,
    };
  }

  private btnStyle(extra?: Style): Style {
    return {
      cursor: 'pointer', border: 'none', borderRadius: '4px', padding: '3px 8px', background: '#3a3d42', color: '#e6e6e6', fontFamily: 'inherit', fontSize: '11px', ...extra,
    };
  }

  private label(key: string): HTMLElement {
    const node = el('span', { width: '52px', flexShrink: '0', color: '#8a9099' });
    this.pushText(node, key);
    return node;
  }

  private labelRaw(text: string): HTMLElement {
    return el('span', { width: '52px', flexShrink: '0', color: '#8a9099' }, text);
  }

  private pushText(node: HTMLElement, key: string) {
    node.textContent = STRINGS[this.lang][key];
    this.texts.push({ node, key });
  }

  // ---- 公共 API ----
  /** 增量更新（换底图/geojson/语言/颜色等）。 */
  update(patch: Partial<GeoBasemapAlignerOptions>): void {
    this.opts = { ...this.opts, ...patch };
    if (patch.geojson) this.setGeojson(patch.geojson);
    if (patch.baseImage !== undefined) {
      if (patch.baseImage) this.setBaseImage(patch.baseImage);
      else { this.img.removeAttribute('src'); this.img.style.display = 'none'; }
    }
    if (patch.baseImageFit) this.img.style.objectFit = patch.baseImageFit;
    if (patch.baseImageStyle) Object.assign(this.img.style, patch.baseImageStyle as Style);
    if (patch.overlayColor) {
      this.overlayColor = patch.overlayColor;
      this.layer.setOverlayColor(patch.overlayColor);
    }
    if (patch.lang) this.setLang(patch.lang);
    if (patch.overlayColor) this.applyAll(false);
    if (patch.width !== undefined) this.root.style.width = patch.width != null ? `${patch.width}px` : '100%';
    if (patch.height !== undefined) this.root.style.height = patch.height != null ? `${patch.height}px` : '100%';
    if (patch.globalFit !== undefined) {
      this.globalFit = patch.globalFit;
      this.gfCheck.checked = patch.globalFit;
    }
    this.applySize();
  }

  /** 取最近一次对齐参数。 */
  getParams(): AlignParams {
    return this.lastParams;
  }

  /** 卸载并清理。 */
  destroy(): void {
    this.layer.dispose();
    this.rootRO?.disconnect();
    this.dropOverlay.remove();
    this.panel.remove();
    this.scroller.remove();
  }
}

export default GeoBasemapAligner;

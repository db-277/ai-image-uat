import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Image as ImageIcon,
  Info,
  Layers,
  Loader2,
  Lock,
  MapPin,
  Package,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCatalogHistoryStore } from '../../stores/useCatalogHistoryStore';
import { creativeAssetUrl } from '../../lib/creatives-cdn';
import { useAdminTelemetryStore } from '../../stores/useAdminTelemetryStore';
import { tokenStorage } from '../../lib/api/client';
import { createTraceId, redactPayload } from '../../lib/admin/trace';
import { buildRedactedAttemptRecord } from '../../lib/admin/gemini-adapter';
import { nowISTDateString, nowISTTimestamp } from '../../lib/time';
import { MICRO_CREDITS_PER_CREDIT } from '../../lib/admin/ledger';
import {
  AI_ENGINE_OPTIONS,
  ASPECT_RATIO_OPTIONS,
  GENDER_OPTIONS,
  getResolutionCreditCost,
  RESOLUTION_OPTIONS,
  type GenderOption,
} from '../../lib/ai-models';
import {
  runCatalogShootServerFn,
  runColorwayVariantServerFn,
} from '../../lib/server/generation';
import { CreateModelModal, type StudioModelItem } from '../../components/studio/CreateModelModal';
import { GenerateLocationModal } from '../../components/studio/GenerateLocationModal';
import { SelectField } from '../../components/ui/SelectField';
import { STUDIO_ENVIRONMENTS } from '../../lib/environments';
import {
  buildBrandTwinGuidance,
  readBrandTwin,
  saveBrandTwin,
  syncBrandTwinFromCloud,
  type BrandTwinProfile,
} from '../../lib/brand-twin';
import {
  MARKETPLACE_PACK_SHOTS,
  buildMarketplacePackZip,
  type MarketplacePackResult,
} from '../../lib/marketplace-pack';

export const Route = createFileRoute('/app/create')({ component: CreationEngine });

function PickerModalShell({
  open,
  eyebrow,
  title,
  maxWidth = 'max-w-3xl',
  headerAction,
  onClose,
  children,
}: {
  open: boolean;
  eyebrow: string;
  title: string;
  maxWidth?: string;
  headerAction?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[85vh] w-full ${maxWidth} flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-6 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              {eyebrow}
            </p>
            <h3 className="font-serif text-xl text-zinc-900">{title}</h3>
          </div>
          <div className="flex items-center gap-2">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
            >
              Close
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

const DEFAULT_MODELS: StudioModelItem[] = [
  // Women (4 global regions)
  {
    id: 'default-elena',
    name: 'Elena Vance',
    gender: 'Women',
    tag: 'Women · European Editorial',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-elena.jpg'),
    build: 'Slim',
  },
  {
    id: 'default-chloe',
    name: 'Chloé Dubois',
    gender: 'Women',
    tag: 'Women · Parisian Classic',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-chloe.jpg'),
    build: 'Average',
  },
  {
    id: 'default-ananya',
    name: 'Ananya Sharma',
    gender: 'Women',
    tag: 'Women · Indian / South Asian',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-ananya.jpg'),
    build: 'Slim',
  },
  {
    id: 'default-amara',
    name: 'Amara Okafor',
    gender: 'Women',
    tag: 'Women · African Global',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-amara.jpg'),
    build: 'Athletic',
  },
  // Men (4 global regions)
  {
    id: 'default-marcus',
    name: 'Marcus Sterling',
    gender: 'Men',
    tag: 'Men · Western Tailoring',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-marcus.jpg'),
    build: 'Athletic',
  },
  {
    id: 'default-kenji',
    name: 'Kenji Sato',
    gender: 'Men',
    tag: 'Men · East Asian / Tokyo',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-kenji.jpg'),
    build: 'Slim',
  },
  {
    id: 'default-aarav',
    name: 'Aarav Kapoor',
    gender: 'Men',
    tag: 'Men · Indian / South Asian',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-aarav.jpg'),
    build: 'Athletic',
  },
  {
    id: 'default-mateo',
    name: 'Mateo Silva',
    gender: 'Men',
    tag: 'Men · Latin / Mediterranean',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-mateo.jpg'),
    build: 'Average',
  },
  // Kids — Boys (3 global regions)
  {
    id: 'default-leo',
    name: 'Leo Mercer',
    gender: 'Kids — Boys',
    tag: 'Kids — Boys · Western',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-leo.jpg'),
    build: 'Average',
  },
  {
    id: 'default-kabir',
    name: 'Kabir Verma',
    gender: 'Kids — Boys',
    tag: 'Kids — Boys · Indian',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-kabir.jpg'),
    build: 'Average',
  },
  {
    id: 'default-haruto',
    name: 'Haruto Tanaka',
    gender: 'Kids — Boys',
    tag: 'Kids — Boys · East Asian',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-haruto.jpg'),
    build: 'Slim',
  },
  // Kids — Girls (3 global regions)
  {
    id: 'default-maya',
    name: 'Maya Lin',
    gender: 'Kids — Girls',
    tag: 'Kids — Girls · East Asian',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-maya.jpg'),
    build: 'Slim',
  },
  {
    id: 'default-zara',
    name: 'Zara Nair',
    gender: 'Kids — Girls',
    tag: 'Kids — Girls · Indian',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-zara.jpg'),
    build: 'Slim',
  },
  {
    id: 'default-sofia',
    name: 'Sofia Rossi',
    gender: 'Kids — Girls',
    tag: 'Kids — Girls · European',
    avatar: creativeAssetUrl('/creatives/model-bodysuit-sofia.jpg'),
    build: 'Average',
  },
];

const APPAREL_CATEGORIES = [
  'Custom',
  'T-Shirt',
  'Pants / Trousers',
  'Tank Top',
  'Crop Top',
  'Skirt',
  'Bodysuit',
  'Shirt / Blouse',
  'Dress / Gown',
  'Hoodie / Sweatshirt',
  'Jacket / Coat',
  'Kurti / Ethnic Set',
  'Saree / Lehenga',
  'Shorts / Co-ord Set',
];

export function CreationEngine() {
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);
  const addCreation = useCatalogHistoryStore((s) => s.addCreation);
  const addTransaction = useCatalogHistoryStore((s) => s.addTransaction);
  const customModels = useCatalogHistoryStore((s) => s.customModels);
  const addCustomModel = useCatalogHistoryStore((s) => s.addCustomModel);
  const customLocations = useCatalogHistoryStore((s) => s.customLocations);
  const addCustomLocation = useCatalogHistoryStore((s) => s.addCustomLocation);

  // Step 1: Apparel & AI Engine
  const [garmentTitle, setGarmentTitle] = useState('');
  const [category, setCategory] = useState('T-Shirt');
  const [customCategory, setCustomCategory] = useState('');
  const [outfitPieces, setOutfitPieces] = useState<Array<{ image: string; label: string }>>([]);
  const [wardrobeModalOpen, setWardrobeModalOpen] = useState(false);
  const [inspectedPieceIndex, setInspectedPieceIndex] = useState<number | null>(null);
  const outfitFileInputRef = useRef<HTMLInputElement>(null);

  const garmentImage = outfitPieces[0]?.image || null;
  const extraGarments = outfitPieces.slice(1);

  const selectedEngine = AI_ENGINE_OPTIONS[0];

  // Step 2: Gender & Model
  const [gender, setGender] = useState<GenderOption>('Women');
  const models = [...customModels, ...DEFAULT_MODELS];
  const [selectedModelId, setSelectedModelId] = useState<string>(models[0].id);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [createModelOpen, setCreateModelOpen] = useState(false);

  // Step 3: Backdrop, Aspect Ratio, Resolution, Prompt
  const environmentItems = [
    ...customLocations.map((name, idx) => ({
      id: `custom-loc-${idx}`,
      name,
      category: 'Custom' as const,
      previewImage: undefined as string | undefined,
    })),
    ...STUDIO_ENVIRONMENTS,
  ];
  const [backdrop, setBackdrop] = useState(environmentItems[0].name);
  const [environmentPickerOpen, setEnvironmentPickerOpen] = useState(false);
  const [environmentCategoryFilter, setEnvironmentCategoryFilter] = useState<'All' | 'Studio' | 'Architectural' | 'Outdoor' | 'Venue' | 'Custom'>('All');
  const [generateLocationOpen, setGenerateLocationOpen] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('3:4');
  const [resolution, setResolution] = useState<'1K' | '2K' | '4K'>('2K');
  const [additionalPrompt, setAdditionalPrompt] = useState('');
  const [shootMode, setShootMode] = useState<
    'on_model' | 'product_studio' | 'white_cutout' | 'ghost_mannequin'
  >('on_model');
  const [productStagingStyle, setProductStagingStyle] = useState('marble-podium');
  const [autoPromptMode, setAutoPromptMode] = useState(false);
  const [garmentDescription, setGarmentDescription] = useState('');
  const [oneLineComment, setOneLineComment] = useState('');
  const [referenceImageDataUrl, setReferenceImageDataUrl] = useState<string | null>(null);
  const [referenceMatchMode, setReferenceMatchMode] = useState<
    'background' | 'pose' | 'lighting' | 'background_and_pose'
  >('background');
  const [lastAutoPromptSummary, setLastAutoPromptSummary] = useState<{
    source: string;
    signals: string[];
  } | null>(null);
  const referenceFileInputRef = useRef<HTMLInputElement | null>(null);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [stageLabel, setStageLabel] = useState('');
  const [generatedOutput, setGeneratedOutput] = useState<{
    id: string;
    title: string;
    image: string;
  } | null>(null);
  const [showFlatlayCompare, setShowFlatlayCompare] = useState(false);
  const [marketplacePack, setMarketplacePack] = useState<MarketplacePackResult[]>([]);
  const [colorwayVariants, setColorwayVariants] = useState<
    Array<{ id: string; colorName: string; image: string }>
  >([]);
  const [customColorway, setCustomColorway] = useState('');
  const [isGeneratingColorway, setIsGeneratingColorway] = useState(false);
  const [brandTwin, setBrandTwin] = useState<BrandTwinProfile>(() => readBrandTwin());
  const isBrandTwinLocked = brandTwin.twinEnabled;
  const BRAND_TWIN_LOCK_MSG = 'House Brand Twin is active — deactivate to browse the full catalog.';

  const BrandTwinLockInfo = () =>
    !isBrandTwinLocked ? null : (
      <span className="group relative inline-flex items-center">
        <span
          tabIndex={0}
          aria-label={BRAND_TWIN_LOCK_MSG}
          className="inline-flex h-5 w-5 cursor-help items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500 transition-colors hover:border-zinc-900 hover:bg-zinc-900 hover:text-white focus:outline-none"
        >
          <Info className="h-3 w-3" />
        </span>
        <span
          role="tooltip"
          className="pointer-events-none invisible absolute left-1/2 bottom-full z-30 mb-2 w-60 -translate-x-1/2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] font-normal leading-snug text-zinc-100 opacity-0 shadow-xl transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
        >
          <span className="flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{BRAND_TWIN_LOCK_MSG}</span>
          </span>
        </span>
      </span>
    );

  const BrandTwinLockTooltip = ({
    align = 'right',
    offset = 'mb-1.5',
  }: {
    align?: 'left' | 'right';
    offset?: 'mb-1.5' | 'mb-2';
  }) =>
    !isBrandTwinLocked ? null : (
      <div
        role="tooltip"
        className={`pointer-events-none invisible absolute ${align === 'left' ? 'left-0' : 'right-0'} bottom-full z-30 ${offset} w-60 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] leading-snug text-zinc-100 opacity-0 shadow-xl transition-all duration-150 group-hover:visible group-hover:opacity-100`}
      >
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{BRAND_TWIN_LOCK_MSG}</span>
        </div>
      </div>
    );

  const applyBrandTwinLock = (twin: BrandTwinProfile) => {
    const twinModel =
      models.find((m) => m.name.toLowerCase() === twin.signatureModelName.toLowerCase()) ||
      models.find((m) => m.gender === twin.signatureGender);
    setGender(twin.signatureGender);
    if (twinModel) {
      setSelectedModelId(twinModel.id);
    }
    setBackdrop(twin.signatureBackdrop);
    const guidance = buildBrandTwinGuidance(twin);
    setAdditionalPrompt((prev) =>
      prev.includes('House Brand Twin')
        ? prev
        : prev.trim()
          ? `${guidance} ${prev.trim()}`
          : guidance
    );
  };

  useEffect(() => {
    const initial = readBrandTwin();
    if (initial.twinEnabled) {
      applyBrandTwinLock(initial);
    }
    void syncBrandTwinFromCloud().then((cloud) => {
      if (!cloud) return;
      setBrandTwin(cloud);
      if (cloud.twinEnabled) {
        applyBrandTwinLock(cloud);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveCategory =
    category === 'Custom' ? customCategory.trim() || 'Custom Apparel' : category;
  const visibleModels = models.filter((m) => m.gender === gender);
  const selectedModel =
    visibleModels.find((m) => m.id === selectedModelId) || visibleModels[0] || models[0];
  const creditCost = getResolutionCreditCost(resolution);

  const handleGenderChange = (nextGender: GenderOption) => {
    setGender(nextGender);
    const firstMatch = models.find((m) => m.gender === nextGender);
    if (firstMatch) {
      setSelectedModelId(firstMatch.id);
    }
    setGeneratedOutput(null);
  };

  const handleOutfitUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 4 - outfitPieces.length);
    if (remainingSlots === 0) {
      toast.info('Maximum 4 apparel pieces allowed per shoot.');
      return;
    }
    const chosen = Array.from(files).slice(0, remainingSlots);
    chosen.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result as string;
        if (dataUrl) {
          setOutfitPieces((prev) =>
            prev.length < 4 ? [...prev, { image: dataUrl, label: '' }] : prev
          );
          if (idx === 0 && !garmentTitle.trim()) {
            setGarmentTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
          }
          setGeneratedOutput(null);
        }
      };
      reader.readAsDataURL(file);
    });
    toast.success(
      chosen.length > 1 ? `${chosen.length} apparel pieces added.` : 'Apparel piece added.'
    );
  };

  const handleToggleBrandTwin = () => {
    const nextEnabled = !brandTwin.twinEnabled;
    const nextTwin: BrandTwinProfile = { ...brandTwin, twinEnabled: nextEnabled };
    setBrandTwin(nextTwin);
    saveBrandTwin(nextTwin);

    if (nextEnabled) {
      applyBrandTwinLock(nextTwin);
      toast.success(
        `Brand Twin activated (${nextTwin.signatureModelName} · ${nextTwin.signatureBackdrop}). Model & environment locked.`
      );
    } else {
      toast.info('Brand Twin deactivated — full model & environment catalog unlocked.');
    }
  };

  const executeSingleShoot = async (params: {
    title: string;
    sourceImage: string;
    shotAspectRatio: string;
    shotGuidance: string;
    stagePrefix?: string;
    balanceBefore: number;
  }): Promise<{
    ok: boolean;
    jobId: string;
    renderImage?: string;
    nextBalance: number;
  }> => {
    const startedAt = Date.now();
    setStageLabel(params.stagePrefix || `Queuing ${selectedEngine.name} studio job…`);
    const authUserForShoot = useAuthStore.getState().user;
    const accessToken = tokenStorage.getAccessToken() || undefined;

    setStageLabel(
      params.stagePrefix ||
        (shootMode === 'product_studio'
          ? 'Staging product in commercial scene…'
          : shootMode === 'white_cutout'
            ? 'Creating pure-white marketplace cutout…'
            : shootMode === 'ghost_mannequin'
              ? 'Reconstructing ghost mannequin…'
              : `Draping ${effectiveCategory.toLowerCase()} onto ${selectedModel.name}…`)
    );

    const shootRes = await runCatalogShootServerFn({
      data: {
        productName: params.title,
        category: effectiveCategory,
        aiModel: selectedEngine.name,
        gender,
        modelName: selectedModel.name,
        modelTag: selectedModel.tag,
        modelBuild: selectedModel.build,
        backdrop,
        aspectRatio: params.shotAspectRatio,
        resolution,
        additionalPrompt: params.shotGuidance,
        garmentDataUrl: params.sourceImage.startsWith('data:') ? params.sourceImage : undefined,
        primaryGarmentLabel: outfitPieces[0]?.label.trim() || '',
        extraGarmentDataUrls: extraGarments
          .map((g) => g.image)
          .filter((u) => u.startsWith('data:')),
        extraGarmentLabels: extraGarments
          .filter((g) => g.image.startsWith('data:'))
          .map((g) => g.label.trim()),
        shootMode,
        productStagingStyle,
        autoPromptMode,
        garmentDescription: autoPromptMode ? garmentDescription.trim() : '',
        oneLineComment: autoPromptMode ? oneLineComment.trim() : '',
        referenceImageDataUrl:
          autoPromptMode && referenceImageDataUrl ? referenceImageDataUrl : undefined,
        referenceMatchMode,
        accessToken,
        userId: authUserForShoot?.id,
        userEmail: authUserForShoot?.email,
        idempotencyKey: crypto.randomUUID(),
      },
    });

    if (!shootRes.ok) {
      toast.error(shootRes.error || 'Could not complete generation.');
      return { ok: false, jobId: shootRes.jobId, nextBalance: params.balanceBefore };
    }

    const serverRes = shootRes;

    if (serverRes.error) {
      const failTraceId = serverRes.traceId || createTraceId();
      useAdminTelemetryStore.getState().recordGeneration({
        id: serverRes.jobId,
        traceId: failTraceId,
        userId: authUserForShoot?.id || 'anonymous',
        userEmail: authUserForShoot?.email || 'creator@atelier.studio',
        modelId: serverRes.modelId || selectedEngine.modelId,
        modelName: selectedEngine.name,
        resolution,
        aspectRatio: params.shotAspectRatio,
        productName: params.title,
        category: effectiveCategory,
        gender,
        castingModelName: selectedModel.name,
        castingModelTag: selectedModel.tag,
        backdrop,
        userGuidance: params.shotGuidance,
        sourceImage: params.sourceImage,
        extraSourceImages: extraGarments.map((g) => g.image),
        promptRedacted: String(redactPayload(serverRes.prompt)),
        status: 'failed',
        creditsChargedMicros: 0,
        providerCostUsdMicros: 0,
        latencyMs: Math.max(100, Date.now() - startedAt),
        attempts: serverRes.attempts || [],
        createdAt: new Date().toISOString(),
      });
      toast.error(serverRes.error);
      return { ok: false, jobId: serverRes.jobId, nextBalance: params.balanceBefore };
    }

    if (!serverRes.configured || !serverRes.renderImage) {
      toast.error('Gemini did not return a render image. Please verify GEMINI_API_KEY.');
      return { ok: false, jobId: serverRes.jobId, nextBalance: params.balanceBefore };
    }
    const renderImage = serverRes.renderImage;
    const renderDurationMs = Math.max(1000, Date.now() - startedAt);
    const nextBalance = Math.max(0, params.balanceBefore - creditCost);
    const traceId = serverRes.traceId || createTraceId();
    const recordedAttempts =
      serverRes.attempts && serverRes.attempts.length > 0
        ? serverRes.attempts
        : [
            buildRedactedAttemptRecord({
              modelId: selectedEngine.modelId,
              httpStatus: 200,
              latencyMs: renderDurationMs,
              providerRequestId: serverRes.jobId,
              resolution,
              requestMeta: {
                productName: params.title,
                category: effectiveCategory,
                aspectRatio: params.shotAspectRatio,
                resolution,
                modelName: selectedModel.name,
              },
              responseMeta: {
                provider: serverRes.provider,
                configured: serverRes.configured,
              },
            }),
          ];
    const providerCostUsdMicros =
      typeof serverRes.providerCostUsdMicros === 'number' && serverRes.providerCostUsdMicros > 0
        ? serverRes.providerCostUsdMicros
        : recordedAttempts.reduce((s, a) => s + a.providerCostUsdMicros, 0);

    const adminTelemetry = useAdminTelemetryStore.getState();
    adminTelemetry.recordGeneration({
      id: serverRes.jobId,
      traceId,
      userId: authUserForShoot?.id || 'anonymous',
      userEmail: authUserForShoot?.email || 'creator@atelier.studio',
      modelId: serverRes.modelId || selectedEngine.modelId,
      modelName: selectedEngine.name,
      resolution,
      aspectRatio: params.shotAspectRatio,
      productName: params.title,
      category: effectiveCategory,
      gender,
      castingModelName: selectedModel.name,
      castingModelTag: selectedModel.tag,
      backdrop,
      userGuidance: params.shotGuidance,
      sourceImage: params.sourceImage,
      extraSourceImages: extraGarments.map((g) => g.image),
      promptRedacted: String(redactPayload(serverRes.prompt)),
      status: 'succeeded',
      creditsChargedMicros: creditCost * MICRO_CREDITS_PER_CREDIT,
      providerCostUsdMicros,
      latencyMs: renderDurationMs,
      renderImage,
      attempts: recordedAttempts,
      createdAt: new Date().toISOString(),
    });
    adminTelemetry.recordLedgerEntry({
      id: `led_${Date.now().toString(36)}`,
      accountId: authUserForShoot?.id || 'workspace',
      userEmail: authUserForShoot?.email || 'creator@atelier.studio',
      type: 'CAPTURE',
      amountMicros: -(creditCost * MICRO_CREDITS_PER_CREDIT),
      balanceAfterMicros: nextBalance * MICRO_CREDITS_PER_CREDIT,
      referenceId: serverRes.jobId,
      reason: `${resolution} Catalog Shoot: ${params.title}`,
      traceId,
      createdAt: new Date().toISOString(),
    });

    addCreation({
      id: serverRes.jobId,
      userId: authUserForShoot?.id,
      title: params.title,
      category: effectiveCategory,
      sourceImage: '',
      renderImage,
      engine: selectedEngine.name,
      resolution,
      aspectRatio: params.shotAspectRatio,
      creditsUsed: creditCost,
      renderDurationMs,
      date: nowISTDateString(),
      prompt: serverRes.prompt,
      modelName: selectedModel.name,
      backdrop,
    });

    addTransaction({
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      date: nowISTTimestamp(),
      type: 'USAGE',
      description: `${resolution} Photoshoot: ${params.title}`,
      amountCredits: -creditCost,
      balanceAfter: nextBalance,
    });

    updateCreditBalance(nextBalance);
    if (
      autoPromptMode &&
      Array.isArray(serverRes.learnedSignals) &&
      serverRes.learnedSignals.length > 0
    ) {
      setLastAutoPromptSummary({
        source: serverRes.promptSource || 'deterministic',
        signals: serverRes.learnedSignals,
      });
    } else {
      setLastAutoPromptSummary(null);
    }
    return { ok: true, jobId: serverRes.jobId, renderImage, nextBalance };
  };

  const handleReferencePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file for the reference photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Reference photo must be under 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateColorway = async (targetColor: string) => {
    const cleanColor = targetColor.trim();
    if (!generatedOutput || !generatedOutput.image.startsWith('data:')) {
      toast.error('Generate a shoot image first to create colorway variants.');
      return;
    }
    if (cleanColor.length < 2) {
      toast.error('Enter a target color name (e.g., Burgundy, Ivory, Navy Blue).');
      return;
    }
    if (creditBalance < creditCost) {
      toast.error('Not enough credits for a colorway variant.');
      return;
    }
    const accessToken = tokenStorage.getAccessToken() || undefined;
    setIsGeneratingColorway(true);
    try {
      const res = await runColorwayVariantServerFn({
        data: {
          sourceImageDataUrl: generatedOutput.image,
          targetColor: cleanColor,
          productName: garmentTitle.trim() || effectiveCategory,
          category: effectiveCategory,
          aspectRatio,
          resolution,
          accessToken,
          idempotencyKey: crypto.randomUUID(),
        },
      });
      if (!res.ok || !res.renderImage) {
        toast.error(res.error || 'Could not generate colorway variant.');
        return;
      }
      setColorwayVariants((prev) => [
        { id: res.jobId, colorName: res.colorName, image: res.renderImage! },
        ...prev,
      ]);
      const nextBalance = Math.max(0, creditBalance - (res.creditsCharged || creditCost));
      updateCreditBalance(nextBalance);
      setCustomColorway('');
      toast.success(`${cleanColor} colorway generated!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Colorway generation failed.');
    } finally {
      setIsGeneratingColorway(false);
    }
  };

  const handleGenerate = async () => {
    if (category === 'Custom' && !customCategory.trim()) {
      toast.error('Please specify your custom apparel category.');
      return;
    }
    if (!garmentImage) {
      toast.error('Please upload an apparel photo first.');
      return;
    }
    if (autoPromptMode && garmentDescription.trim().length < 5) {
      toast.error(
        'Please describe your uploaded garment photo in Auto-Prompt mode (at least 5 characters) to prevent errors.'
      );
      return;
    }
    if (creditBalance < creditCost) {
      toast.error('Not enough credits for this engine.');
      return;
    }
    const telemetryState = useAdminTelemetryStore.getState();
    if (telemetryState.geminiKillSwitch || telemetryState.disabledModelIds.includes(selectedEngine.modelId)) {
      toast.error(`${selectedEngine.name} is currently disabled by Admin Control Plane.`);
      return;
    }

    const title = garmentTitle.trim() || `${effectiveCategory} Catalog Look`;
    setIsGenerating(true);
    setGeneratedOutput(null);
    setMarketplacePack([]);
    setShowFlatlayCompare(false);

    try {
      const res = await executeSingleShoot({
        title,
        sourceImage: garmentImage,
        shotAspectRatio: aspectRatio,
        shotGuidance: additionalPrompt,
        balanceBefore: creditBalance,
      });
      if (res.ok && res.renderImage) {
        setGeneratedOutput({ id: res.jobId, title, image: res.renderImage });
        toast.success('Catalog photoshoot generated and saved to Catalog Creation History.');
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Failed to generate catalog photoshoot.';
      toast.error(msg);
    } finally {
      setIsGenerating(false);
      setStageLabel('');
    }
  };

  const handleGenerateMarketplacePack = async () => {
    if (category === 'Custom' && !customCategory.trim()) {
      toast.error('Please specify your custom apparel category.');
      return;
    }
    if (!garmentImage) {
      toast.error('Please upload an apparel photo first.');
      return;
    }
    const packCost = creditCost * MARKETPLACE_PACK_SHOTS.length;
    if (creditBalance < packCost) {
      toast.error(`4-Shot Marketplace Pack requires ${packCost} credits.`);
      return;
    }
    const telemetryState = useAdminTelemetryStore.getState();
    if (telemetryState.geminiKillSwitch || telemetryState.disabledModelIds.includes(selectedEngine.modelId)) {
      toast.error(`${selectedEngine.name} is currently disabled by Admin Control Plane.`);
      return;
    }

    const baseTitle = garmentTitle.trim() || `${effectiveCategory} Catalog Look`;
    setIsGenerating(true);
    setGeneratedOutput(null);
    setMarketplacePack([]);
    setShowFlatlayCompare(false);

    try {
      let runningBalance = creditBalance;
      const results: MarketplacePackResult[] = [];
      for (let i = 0; i < MARKETPLACE_PACK_SHOTS.length; i++) {
        const spec = MARKETPLACE_PACK_SHOTS[i];
        const shotGuidance = [spec.guidance, additionalPrompt.trim()].filter(Boolean).join(' ');
        const res = await executeSingleShoot({
          title: `${baseTitle} — ${spec.label}`,
          sourceImage: garmentImage,
          shotAspectRatio: spec.aspectRatio,
          shotGuidance,
          stagePrefix: `Marketplace Pack (${i + 1}/4): ${spec.label}…`,
          balanceBefore: runningBalance,
        });
        if (res.ok && res.renderImage) {
          runningBalance = res.nextBalance;
          results.push({
            id: spec.id,
            label: spec.label,
            marketplaceTag: spec.marketplaceTag,
            aspectRatio: spec.aspectRatio,
            image: res.renderImage,
            jobId: res.jobId,
          });
          setMarketplacePack([...results]);
        }
      }
      if (results.length > 0) {
        setGeneratedOutput({
          id: results[0].jobId,
          title: `${baseTitle} (4-Shot Pack)`,
          image: results[0].image,
        });
        toast.success(`Generated ${results.length}/4 Marketplace Pack shots!`);
      }
    } catch {
      toast.error('Failed to complete 4-Shot Marketplace Pack.');
    } finally {
      setIsGenerating(false);
      setStageLabel('');
    }
  };

  const handleDownloadMarketplaceZip = () => {
    if (marketplacePack.length === 0) return;
    const skuTitle = garmentTitle.trim() || `${effectiveCategory}-catalog-pack`;
    const zipped = buildMarketplacePackZip({
      skuTitle,
      modelName: selectedModel.name,
      backdrop,
      resolution,
      shots: marketplacePack,
    });
    const blob = new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${skuTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-marketplace-pack.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${marketplacePack.length}-shot Marketplace ZIP.`);
  };

  const handleDownload = () => {
    if (!generatedOutput) return;
    const link = document.createElement('a');
    link.href = generatedOutput.image;
    link.download = `${generatedOutput.id}-${resolution}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Downloaded ${generatedOutput.id} (${resolution})`);
  };

  const previewSrc = generatedOutput
    ? showFlatlayCompare && garmentImage
      ? garmentImage
      : generatedOutput.image
    : null;

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            CREATION ENGINE
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Apparel to Catalog Photoshoot
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            Upload your apparel, choose an AI model &amp; studio cast, and render catalog-ready imagery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleBrandTwin}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-[12px] font-medium transition-colors ${
              isBrandTwinLocked
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 hover:text-zinc-900'
            }`}
          >
            {isBrandTwinLocked ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isBrandTwinLocked
              ? `Brand Twin Active (${brandTwin.signatureModelName}) · Deactivate`
              : `Activate Brand Twin (${brandTwin.signatureModelName})`}
          </button>

          <Link
            to="/app/creations"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 text-[12px] font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:text-zinc-900"
          >
            View Catalog History
          </Link>
        </div>
      </div>

      {/* 2-Column Studio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: 3 Clean Steps */}
        <div className="space-y-5 lg:col-span-7">
          {/* Step 1: Apparel & AI Engine */}
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">
                1
              </span>
              <h2 className="text-[14px] font-semibold text-zinc-900">Apparel Details</h2>
            </div>

            {/* Clean Upload Dropzone (Sample garments removed) */}
            <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700">
                    <Upload className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-zinc-900">
                      {outfitPieces.length > 0
                        ? `${outfitPieces.length} of 4 Outfit Pieces Attached`
                        : 'Upload up to 4 Outfit Pieces'}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Combine apparel, footwear, and accessories into one styled look.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWardrobeModalOpen(true)}
                  className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3.5 text-[12px] font-medium text-zinc-800 transition-colors hover:border-zinc-400"
                >
                  {outfitPieces.length > 0 ? 'Edit Wardrobe' : 'Upload Garments'}
                </button>
              </div>

              {outfitPieces.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-zinc-200/80 pt-3 sm:grid-cols-2">
                  {outfitPieces.map((piece, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setInspectedPieceIndex(idx)}
                      className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white p-2 text-left transition-colors hover:border-zinc-400"
                    >
                      <img
                        src={piece.image}
                        alt={`Piece ${idx + 1}`}
                        className="h-10 w-10 shrink-0 rounded object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[9px] uppercase text-zinc-500">
                          Piece {idx + 1}
                        </div>
                        <div className="truncate text-[11px] font-medium text-zinc-800">
                          {piece.label.trim() || 'Click to view'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Product Name
                </label>
                <input
                  type="text"
                  value={garmentTitle}
                  onChange={(e) => setGarmentTitle(e.target.value)}
                  placeholder="e.g. Tailored Wool Blazer"
                  className="block h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] text-zinc-900 outline-none transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Apparel Category
                </label>
                <SelectField
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {APPAREL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c === 'Custom' ? 'Custom Category' : c}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            {category === 'Custom' && (
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Custom Apparel Category
                </label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Write exact apparel type (e.g. Oversized Cargo Pants, Halter Tank, Corset Top)…"
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-[13px] text-zinc-900 outline-none transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:bg-white"
                />
              </div>
            )}
          </section>

          {/* Step 2: Gender & Model Selection */}
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">
                  2
                </span>
                <h2 className="text-[14px] font-semibold text-zinc-900">Gender &amp; Model</h2>
                <BrandTwinLockInfo />
              </div>

              <div className="group relative">
                <button
                  type="button"
                  onClick={() => {
                    if (isBrandTwinLocked) {
                      toast.info(BRAND_TWIN_LOCK_MSG);
                      return;
                    }
                    setCreateModelOpen(true);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors ${
                    isBrandTwinLocked
                      ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-400 hover:bg-white'
                  }`}
                >
                  {isBrandTwinLocked ? <Lock className="h-3 w-3" /> : <Plus className="h-3.5 w-3.5" />}
                  Create a Model
                </button>
                <BrandTwinLockTooltip offset="mb-2" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-zinc-800">
                  Shoot Mode
                </label>
                <span className="text-[10px] text-zinc-500">
                  {shootMode === 'on_model'
                    ? 'AI model wears your garment'
                    : shootMode === 'product_studio'
                      ? 'No model — commercial lifestyle staging'
                      : shootMode === 'white_cutout'
                        ? 'No model — pure white #FFFFFF marketplace packshot'
                        : 'No model — invisible mannequin reconstruction'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: 'on_model', label: 'On-Model' },
                    { id: 'product_studio', label: 'Product Studio' },
                    { id: 'white_cutout', label: 'White Cutout' },
                    { id: 'ghost_mannequin', label: 'Ghost Mannequin' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setShootMode(m.id)}
                    className={`rounded-xl border px-3 py-2 text-[11px] font-semibold transition-colors ${
                      shootMode === m.id
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:bg-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {shootMode === 'product_studio' && (
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Staging Surface &amp; Style
                </label>
                <SelectField
                  value={productStagingStyle}
                  onChange={(e) => setProductStagingStyle(e.target.value)}
                >
                  <option value="marble-podium">Minimalist Marble Podium</option>
                  <option value="travertine-plinth">Warm Travertine Plinth</option>
                  <option value="daylight-linen">Soft Daylight Linen</option>
                  <option value="water-reflection">Mirror / Water Reflection</option>
                  <option value="vanity-tabletop">Luxury Vanity Tabletop</option>
                  <option value="shadow-wall">Editorial Shadow Wall</option>
                </SelectField>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="group relative">
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Select Gender
                </label>
                <SelectField
                  value={gender}
                  disabled={isBrandTwinLocked}
                  className={isBrandTwinLocked ? 'cursor-not-allowed opacity-60' : ''}
                  onChange={(e) => {
                    if (isBrandTwinLocked) {
                      toast.info(BRAND_TWIN_LOCK_MSG);
                      return;
                    }
                    handleGenderChange(e.target.value as GenderOption);
                  }}
                >
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </SelectField>
                <BrandTwinLockTooltip align="left" />
              </div>

              <div className="group relative">
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Casting Model ({visibleModels.length})
                </label>
                <button
                  type="button"
                  aria-disabled={isBrandTwinLocked}
                  onClick={() => {
                    if (isBrandTwinLocked) {
                      toast.info(BRAND_TWIN_LOCK_MSG);
                      return;
                    }
                    setModelPickerOpen(true);
                  }}
                  className={`flex h-10 w-full items-center justify-between rounded-xl border border-zinc-200 px-2.5 text-left transition-colors ${
                    isBrandTwinLocked
                      ? 'cursor-not-allowed bg-zinc-100/80 opacity-75'
                      : 'bg-zinc-50 hover:border-zinc-400 hover:bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={selectedModel.avatar}
                      alt={selectedModel.name}
                      className="h-7 w-7 shrink-0 rounded-lg border border-zinc-200 object-cover object-top"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-zinc-900">
                        {selectedModel.name}
                      </div>
                      <div className="truncate text-[10px] text-zinc-500">{selectedModel.tag}</div>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700">
                    {isBrandTwinLocked ? (
                      <>
                        <Lock className="h-3 w-3 text-zinc-500" />
                        Locked
                      </>
                    ) : (
                      'Browse'
                    )}
                  </span>
                </button>
                <BrandTwinLockTooltip />
              </div>
            </div>
          </section>

          {/* Step 3: Backdrop, Aspect Ratio, Resolution & Prompt */}
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">
                3
              </span>
              <h2 className="text-[14px] font-semibold text-zinc-900">
                Studio Backdrop &amp; Output
              </h2>
              <BrandTwinLockInfo />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[11px] font-medium text-zinc-600">
                  Studio Backdrop &amp; Environment
                </label>
                <div className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      if (isBrandTwinLocked) {
                        toast.info(BRAND_TWIN_LOCK_MSG);
                        return;
                      }
                      setGenerateLocationOpen(true);
                    }}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      isBrandTwinLocked
                        ? 'cursor-not-allowed text-zinc-400'
                        : 'text-zinc-700 hover:text-zinc-900'
                    }`}
                  >
                    {isBrandTwinLocked ? <Lock className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                    Generate Custom Environment
                  </button>
                  <BrandTwinLockTooltip />
                </div>
              </div>
              {(() => {
                const selectedEnv =
                  environmentItems.find((e) => e.name === backdrop) || environmentItems[0];
                return (
                  <div className="group relative">
                    <button
                      type="button"
                      aria-disabled={isBrandTwinLocked}
                      onClick={() => {
                        if (isBrandTwinLocked) {
                          toast.info(BRAND_TWIN_LOCK_MSG);
                          return;
                        }
                        setEnvironmentPickerOpen(true);
                      }}
                      className={`flex h-12 w-full items-center justify-between rounded-xl border border-zinc-200 px-2.5 text-left transition-colors ${
                        isBrandTwinLocked
                          ? 'cursor-not-allowed bg-zinc-100/80 opacity-75'
                          : 'bg-zinc-50 hover:border-zinc-400 hover:bg-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {selectedEnv?.previewImage ? (
                          <img
                            src={selectedEnv.previewImage}
                            alt={selectedEnv.name}
                            className="h-8 w-8 shrink-0 rounded-lg border border-zinc-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-500">
                            <MapPin className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium text-zinc-900">
                            {selectedEnv?.name || backdrop}
                          </div>
                          <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                            {selectedEnv?.category || 'Environment'} · {environmentItems.length} options
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700">
                        {isBrandTwinLocked ? (
                          <>
                            <Lock className="h-3 w-3 text-zinc-500" />
                            Locked
                          </>
                        ) : (
                          'Browse'
                        )}
                      </span>
                    </button>
                    <BrandTwinLockTooltip />
                  </div>
                );
              })()}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Aspect Ratio
                </label>
                <SelectField
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                >
                  {ASPECT_RATIO_OPTIONS.map((ar) => (
                    <option key={ar.value} value={ar.value}>
                      {ar.label}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-zinc-600">
                  Output Resolution
                </label>
                <SelectField
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as '1K' | '2K' | '4K')}
                >
                  {RESOLUTION_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label} ({getResolutionCreditCost(r.value)} Cr)
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-zinc-800">
                  Prompt Direction Mode
                </label>
                <div className="inline-flex rounded-full border border-zinc-200 bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAutoPromptMode(false)}
                    className={`rounded-full px-3 py-1 font-medium transition-colors ${
                      !autoPromptMode
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Manual
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoPromptMode(true)}
                    className={`rounded-full px-3 py-1 font-medium transition-colors ${
                      autoPromptMode
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Auto-Prompt (AI)
                  </button>
                </div>
              </div>

              {!autoPromptMode ? (
                <textarea
                  rows={3}
                  value={additionalPrompt}
                  onChange={(e) => setAdditionalPrompt(e.target.value)}
                  placeholder="Add lighting, pose, camera angle, or styling instructions..."
                  className="w-full resize-none rounded-xl border border-zinc-200 bg-white p-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
                />
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-700">
                      Describe Uploaded Garment <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={garmentDescription}
                      onChange={(e) => setGarmentDescription(e.target.value)}
                      placeholder="e.g., Emerald green Banarasi silk saree with gold zari border"
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
                    />
                    <p className="mt-1 text-[10px] text-zinc-500">
                      Required in Auto-Prompt mode so the backend locks exact fabric, color, and silhouette.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-700">
                      One-Line Comment / Direction
                    </label>
                    <input
                      type="text"
                      value={oneLineComment}
                      onChange={(e) => setOneLineComment(e.target.value)}
                      placeholder="e.g., Golden hour European street, relaxed walking pose"
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-zinc-700">
                        Reference Photo (Optional)
                      </label>
                      <input
                        ref={referenceFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleReferencePhotoUpload}
                        className="hidden"
                      />
                      {referenceImageDataUrl ? (
                        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-1.5">
                          <img
                            src={referenceImageDataUrl}
                            alt="Style reference"
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                          <span className="flex-1 truncate text-[11px] text-zinc-600">
                            Reference attached
                          </span>
                          <button
                            type="button"
                            onClick={() => setReferenceImageDataUrl(null)}
                            aria-label="Remove reference photo"
                            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => referenceFileInputRef.current?.click()}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-white text-[11px] font-medium text-zinc-700 transition-colors hover:border-zinc-900 hover:text-zinc-900"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Upload Reference
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-zinc-700">
                        Match From Reference
                      </label>
                      <SelectField
                        value={referenceMatchMode}
                        onChange={(e) =>
                          setReferenceMatchMode(
                            e.target.value as
                              | 'background'
                              | 'pose'
                              | 'lighting'
                              | 'background_and_pose'
                          )
                        }
                      >
                        <option value="background">Background &amp; Setting</option>
                        <option value="pose">Pose &amp; Framing</option>
                        <option value="lighting">Lighting &amp; Mood</option>
                        <option value="background_and_pose">Background + Pose</option>
                      </SelectField>
                    </div>
                  </div>

                  <p className="text-[10px] leading-relaxed text-zinc-500">
                    Backend Intelligence simplifies your note into a provider-ready prompt. Reference photo matches only the selected aspect — your uploaded garment is never overwritten.
                  </p>

                  {lastAutoPromptSummary && lastAutoPromptSummary.signals.length > 0 && (
                    <div className="rounded-lg border border-zinc-200 bg-white p-2.5 text-[10px] text-zinc-600">
                      <div className="mb-1 flex items-center justify-between font-semibold text-zinc-800">
                        <span>Prompt Intelligence Summary</span>
                        <span className="font-mono text-[9px] uppercase text-zinc-500">
                          {lastAutoPromptSummary.source}
                        </span>
                      </div>
                      <ul className="list-disc space-y-0.5 pl-3.5">
                        {lastAutoPromptSummary.signals.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 text-[12px] font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Shoot ({creditCost} Cr)
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleGenerateMarketplacePack}
                disabled={isGenerating}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-4 text-[12px] font-semibold text-zinc-900 transition-colors hover:border-zinc-900 hover:bg-zinc-50 disabled:opacity-60"
              >
                <Package className="h-4 w-4" />
                4-Shot Marketplace Pack ({creditCost * 4} Cr)
              </button>
            </div>
          </section>
        </div>

        {/* Right: Preview & Result */}
        <div className="flex flex-col lg:col-span-5">
          <div className="flex flex-1 flex-col rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-zinc-500" />
                <span className="text-[13px] font-semibold text-zinc-900">
                  {generatedOutput ? 'Catalog Result' : 'Generated Preview'}
                </span>
              </div>

              {generatedOutput && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  <Check className="h-3 w-3" />
                  Saved to History
                </span>
              )}
            </div>

            <div className="relative flex min-h-[380px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={garmentTitle || 'Apparel preview'}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="px-6 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-zinc-400" />
                  <p className="mt-2 text-[13px] font-medium text-zinc-700">
                    Generated preview will appear here
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    {outfitPieces.length > 0
                      ? `${outfitPieces.length} apparel piece${outfitPieces.length > 1 ? 's' : ''} ready — click Generate Shoot to render`
                      : 'Upload 1–4 apparel pieces and click Generate Shoot'}
                  </p>
                </div>
              )}

              {isGenerating && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 px-6 text-center backdrop-blur-xs">
                  <Loader2 className="h-7 w-7 animate-spin text-zinc-900" />
                  <p className="mt-3 text-[13px] font-medium text-zinc-900">{stageLabel}</p>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {resolution} · {aspectRatio}
                  </p>
                </div>
              )}
            </div>

            {generatedOutput ? (
              <div className="mt-4 space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFlatlayCompare((v) => !v)}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-white text-[12px] font-medium text-zinc-700 hover:border-zinc-400"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {showFlatlayCompare ? 'Show Catalog Render' : 'Compare Apparel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-zinc-900 text-[12px] font-semibold text-white hover:bg-zinc-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download {resolution}
                  </button>
                </div>

                <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                      1-CLICK COLORWAY VARIANTS ({creditCost} Cr)
                    </span>
                    <span className="text-[10px] text-zinc-500">Same pose &amp; lighting</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { name: 'Ivory', hex: '#F5F2EB' },
                      { name: 'Jet Black', hex: '#18181B' },
                      { name: 'Navy Blue', hex: '#1E3A5F' },
                      { name: 'Emerald Green', hex: '#0F5C4A' },
                      { name: 'Burgundy', hex: '#6B1D2A' },
                      { name: 'Camel', hex: '#B88B5A' },
                    ].map((swatch) => (
                      <button
                        key={swatch.name}
                        type="button"
                        disabled={isGeneratingColorway}
                        onClick={() => void handleGenerateColorway(swatch.name)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[10px] font-medium text-zinc-800 transition-colors hover:border-zinc-900 disabled:opacity-50"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-zinc-300"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        {swatch.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customColorway}
                      onChange={(e) => setCustomColorway(e.target.value)}
                      placeholder="Custom color (e.g., Dusty Rose, Sage)"
                      className="h-8 flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] text-zinc-900 outline-none focus:border-zinc-900"
                    />
                    <button
                      type="button"
                      disabled={isGeneratingColorway || customColorway.trim().length < 2}
                      onClick={() => void handleGenerateColorway(customColorway)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {isGeneratingColorway ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        'Apply'
                      )}
                    </button>
                  </div>
                  {colorwayVariants.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {colorwayVariants.map((cv) => (
                        <button
                          key={cv.id}
                          type="button"
                          onClick={() =>
                            setGeneratedOutput({
                              id: cv.id,
                              title: `${generatedOutput.title} (${cv.colorName})`,
                              image: cv.image,
                            })
                          }
                          className="overflow-hidden rounded-lg border border-zinc-200 bg-white text-left hover:border-zinc-900"
                        >
                          <img
                            src={cv.image}
                            alt={cv.colorName}
                            className="h-20 w-full object-cover object-top"
                          />
                          <div className="truncate px-1.5 py-1 text-[9px] font-semibold text-zinc-800">
                            {cv.colorName}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {marketplacePack.length > 0 && (
                  <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                        4-SHOT MARKETPLACE PACK ({marketplacePack.length}/4)
                      </span>
                      <button
                        type="button"
                        onClick={handleDownloadMarketplaceZip}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800"
                      >
                        <Download className="h-3 w-3" />
                        Download Marketplace ZIP
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {marketplacePack.map((shot) => (
                        <button
                          key={shot.id}
                          type="button"
                          onClick={() =>
                            setGeneratedOutput({
                              id: shot.jobId,
                              title: shot.label,
                              image: shot.image,
                            })
                          }
                          className="group overflow-hidden rounded-lg border border-zinc-200 bg-white text-left transition-colors hover:border-zinc-900"
                        >
                          <img
                            src={shot.image}
                            alt={shot.label}
                            className="h-24 w-full object-cover object-top"
                          />
                          <div className="px-2 py-1">
                            <div className="truncate text-[10px] font-semibold text-zinc-900">
                              {shot.label}
                            </div>
                            <div className="font-mono text-[9px] text-zinc-500">
                              {shot.aspectRatio}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-[12px] text-zinc-600">
                Model:{' '}
                <strong className="text-zinc-900">{selectedModel.name}</strong> · Backdrop:{' '}
                <strong className="text-zinc-900">{backdrop}</strong>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create a Model Modal (Reference 2) */}
      <CreateModelModal
        open={createModelOpen}
        initialGender={gender}
        creditBalance={creditBalance}
        onClose={() => setCreateModelOpen(false)}
        onSaveModel={(newModel, spent) => {
          addCustomModel(newModel);
          setGender(newModel.gender);
          setSelectedModelId(newModel.id);
          if (spent > 0) {
            const nextBalance = Math.max(0, creditBalance - spent);
            updateCreditBalance(nextBalance);
            addTransaction({
              id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
              date: nowISTTimestamp(),
              type: 'USAGE',
              description: `Custom Model Casting: ${newModel.name}`,
              amountCredits: -spent,
              balanceAfter: nextBalance,
            });
          }
          toast.success(`Model "${newModel.name}" saved and selected.`);
        }}
      />

      {/* Casting Model Picker Dialog */}
      <PickerModalShell
        open={modelPickerOpen}
        eyebrow={`MODEL CASTING · ${gender.toUpperCase()}`}
        title="Select Casting Model"
        onClose={() => setModelPickerOpen(false)}
        headerAction={
          <button
            type="button"
            onClick={() => {
              setModelPickerOpen(false);
              setCreateModelOpen(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Plus className="h-3.5 w-3.5" /> Create a Model
          </button>
        }
      >
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-100 px-6 py-3">
          {GENDER_OPTIONS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => handleGenderChange(g.value)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                gender === g.value
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2 md:grid-cols-3">
          {visibleModels.map((m) => {
            const active = selectedModel.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedModelId(m.id);
                  setGeneratedOutput(null);
                  setModelPickerOpen(false);
                }}
                className={`group overflow-hidden rounded-xl border text-left transition-all ${
                  active
                    ? 'border-zinc-900 ring-2 ring-zinc-900'
                    : 'border-zinc-200 hover:border-zinc-400'
                }`}
              >
                <div className="relative h-44 w-full overflow-hidden bg-zinc-100">
                  <img
                    src={m.avatar}
                    alt={m.name}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-zinc-800 backdrop-blur-xs">
                    {m.build}
                  </span>
                  {active && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className="p-2.5">
                  <div className="truncate text-xs font-semibold text-zinc-900">{m.name}</div>
                  <div className="truncate text-[10px] text-zinc-500">{m.tag}</div>
                </div>
              </button>
            );
          })}
        </div>
      </PickerModalShell>

      {/* Environment Picker Dialog */}
      <PickerModalShell
        open={environmentPickerOpen}
        eyebrow="BACKDROP & ENVIRONMENT"
        title="Select Shoot Environment"
        onClose={() => setEnvironmentPickerOpen(false)}
        headerAction={
          <button
            type="button"
            onClick={() => {
              setEnvironmentPickerOpen(false);
              setGenerateLocationOpen(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <MapPin className="h-3.5 w-3.5" /> Generate Custom
          </button>
        }
      >
        <div className="flex flex-wrap gap-1.5 border-b border-zinc-100 px-6 py-3">
          {(['All', 'Studio', 'Architectural', 'Outdoor', 'Venue', 'Custom'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setEnvironmentCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                environmentCategoryFilter === cat
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2 md:grid-cols-3">
          {environmentItems
            .filter(
              (env) =>
                environmentCategoryFilter === 'All' || env.category === environmentCategoryFilter
            )
            .map((env) => {
              const active = backdrop === env.name;
              return (
                <button
                  key={env.id}
                  type="button"
                  onClick={() => {
                    setBackdrop(env.name);
                    setEnvironmentPickerOpen(false);
                  }}
                  className={`group overflow-hidden rounded-xl border text-left transition-all ${
                    active
                      ? 'border-zinc-900 ring-2 ring-zinc-900'
                      : 'border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  <div className="relative h-28 w-full overflow-hidden bg-zinc-100">
                    {env.previewImage ? (
                      <img
                        src={env.previewImage}
                        alt={env.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-400">
                        <MapPin className="h-6 w-6" />
                      </div>
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-zinc-800 backdrop-blur-xs">
                      {env.category}
                    </span>
                    {active && (
                      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <div className="truncate text-xs font-semibold text-zinc-900">{env.name}</div>
                  </div>
                </button>
              );
            })}
        </div>
      </PickerModalShell>

      {/* Apparel Pieces Popup Modal (up to 4 pieces + optional labels) */}
      <PickerModalShell
        open={wardrobeModalOpen}
        eyebrow="OUTFIT WARDROBE"
        title={`Apparel Pieces (${outfitPieces.length}/4)`}
        maxWidth="max-w-xl"
        onClose={() => setWardrobeModalOpen(false)}
      >
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {outfitPieces.length < 4 && (
            <button
              type="button"
              onClick={() => outfitFileInputRef.current?.click()}
              className="flex w-full items-center justify-between gap-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-4 text-left transition-colors hover:border-zinc-500 hover:bg-zinc-100/70"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700">
                  <Upload className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-zinc-900">
                    Add Apparel Image(s) ({4 - outfitPieces.length} slot{4 - outfitPieces.length === 1 ? '' : 's'} left)
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    PNG, JPG or WEBP · select 1 or multiple files
                  </div>
                </div>
              </div>
              <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-zinc-200 bg-white px-3 text-[12px] font-medium text-zinc-800">
                Browse
              </span>
            </button>
          )}
          <input
            ref={outfitFileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleOutfitUpload(e.target.files);
              e.target.value = '';
            }}
          />

          {outfitPieces.length > 0 && (
            <div className="space-y-3">
              {outfitPieces.map((piece, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 sm:flex-row sm:items-start"
                >
                  <img
                    src={piece.image}
                    alt={`Piece ${idx + 1}`}
                    className="h-20 w-20 shrink-0 rounded-lg border border-zinc-200 bg-white object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                        Piece {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOutfitPieces((prev) => prev.filter((_, i) => i !== idx));
                          setGeneratedOutput(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900"
                      >
                        <X className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={piece.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOutfitPieces((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: val } : item))
                        );
                      }}
                      placeholder="Optional label (e.g. Burgundy tie-neck blouse, Cream trousers)"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {['Topwear', 'Bottomwear', 'Dress', 'Outerwear', 'Footwear', 'Accessories'].map(
                        (chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() =>
                              setOutfitPieces((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, label: chip } : item))
                              )
                            }
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-colors ${
                              piece.label === chip
                                ? 'border-zinc-900 bg-zinc-900 text-white'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                            }`}
                          >
                            {chip}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/70 px-6 py-3.5">
          <span className="text-[11px] text-zinc-500">
            {outfitPieces.length === 0
              ? 'Upload at least 1 piece to generate'
              : `${outfitPieces.length} of 4 pieces ready`}
          </span>
          <button
            type="button"
            onClick={() => setWardrobeModalOpen(false)}
            className="inline-flex h-9 items-center justify-center rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Done
          </button>
        </div>
      </PickerModalShell>

      {/* Piece Image Preview Modal */}
      {inspectedPieceIndex !== null && outfitPieces[inspectedPieceIndex] && (
        <PickerModalShell
          open={true}
          eyebrow={`PIECE ${inspectedPieceIndex + 1} OF ${outfitPieces.length}`}
          title={outfitPieces[inspectedPieceIndex].label.trim() || `Uploaded Piece ${inspectedPieceIndex + 1}`}
          maxWidth="max-w-lg"
          onClose={() => setInspectedPieceIndex(null)}
        >
          <div className="p-6">
            <div className="flex max-h-[55vh] items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <img
                src={outfitPieces[inspectedPieceIndex].image}
                alt={`Piece ${inspectedPieceIndex + 1}`}
                className="max-h-[50vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-100 bg-zinc-50/70 px-6 py-3.5">
            <button
              type="button"
              onClick={() => {
                setInspectedPieceIndex(null);
                setWardrobeModalOpen(true);
              }}
              className="inline-flex h-9 items-center justify-center rounded-full border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-800 hover:border-zinc-400"
            >
              Edit in Wardrobe
            </button>
            <button
              type="button"
              onClick={() => setInspectedPieceIndex(null)}
              className="inline-flex h-9 items-center justify-center rounded-full bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Close
            </button>
          </div>
        </PickerModalShell>
      )}

      {/* Generate Custom Location Modal (Reference 3) */}
      <GenerateLocationModal
        open={generateLocationOpen}
        creditBalance={creditBalance}
        onClose={() => setGenerateLocationOpen(false)}
        onSaveLocation={(locName, spent) => {
          addCustomLocation(locName);
          setBackdrop(locName);
          if (spent > 0) {
            const nextBalance = Math.max(0, creditBalance - spent);
            updateCreditBalance(nextBalance);
            addTransaction({
              id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
              date: nowISTTimestamp(),
              type: 'USAGE',
              description: `Custom Studio Location: ${locName}`,
              amountCredits: -spent,
              balanceAfter: nextBalance,
            });
          }
          toast.success(`Location "${locName}" added to Studio Backdrop.`);
        }}
      />
    </div>
  );
}

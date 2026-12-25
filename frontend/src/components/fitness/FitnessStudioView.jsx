import React, { useMemo, useState, useEffect } from 'react';
import {
  Plus,
  ZoomIn,
  ZoomOut,
  Clock,
  Trash2,
  CheckCircle2,
  Calendar,
  Play,
  Film,
  Target,
} from 'lucide-react';
import GlassCard from '../common/GlassCard';
import GlassButton from '../common/GlassButton';

// Coordinates are hand-traced against the accompanying 1086 × 1448 PNGs.
// All paths use the same coordinate system as the image, so they zoom together.
const CAMERA_PRESETS = {
  full: { label: 'Full body', box: [275, 48, 536, 1362] },
  upper: { label: 'Head to mid body', box: [275, 48, 536, 815] },
  lower: { label: 'Mid body to toes', box: [270, 505, 546, 905] },
  calves: { label: 'Calf focus', box: [370, 965, 346, 445] },
};

const MUSCLES = {
  front: {
    chest:
      'M 528 322 C 490 306 449 317 418 348 L 405 389 Q 418 428 445 439 Q 488 456 528 431 Q 542 415 536 378 Z',
    upper_chest:
      'M 528 322 Q 470 303 418 348 L 405 389 Q 464 361 537 365 Z',
    lower_chest:
      'M 405 389 Q 473 411 537 385 L 534 416 Q 520 449 465 445 Q 425 442 405 389 Z',
    front_delts:
      'M 427 306 Q 386 299 362 343 Q 345 378 355 414 Q 373 397 401 386 Q 413 341 447 319 Z',
    side_delts:
      'M 413 307 Q 368 308 353 354 Q 345 386 355 414 L 375 395 Q 367 350 413 307 Z',
    biceps:
      'M 394 396 Q 371 399 352 431 Q 335 482 349 531 Q 359 551 377 530 Q 412 489 418 441 Q 421 416 407 405 Z',
    forearms:
      'M 343 520 Q 317 547 313 598 L 305 700 L 330 699 Q 343 654 369 607 Q 385 568 373 545 Q 355 579 343 520 Z',
    abs:
      'M 538 445 Q 502 432 482 457 L 487 481 Q 511 477 538 469 Z M 538 488 Q 495 473 489 500 L 488 525 Q 516 539 538 527 Z M 538 540 Q 490 526 489 555 L 490 579 Q 517 591 538 581 Z M 538 594 L 490 594 Q 486 648 517 696 L 538 732 Z',
    obliques:
      'M 421 442 Q 448 477 475 482 L 478 583 Q 476 632 492 676 Q 449 639 430 618 Q 441 569 432 524 Z',
    quads:
      'M 452 654 Q 425 680 410 741 Q 390 827 406 908 Q 421 964 445 971 Q 456 942 463 912 Q 482 951 483 982 Q 501 1000 514 969 Q 536 923 525 851 Q 512 779 475 704 Z',
    tibialis:
      'M 440 1030 Q 406 1060 410 1119 Q 422 1192 434 1268 L 448 1268 Q 449 1180 459 1119 Q 461 1065 440 1030 Z',
  },
  back: {
    traps:
      'M 530 216 Q 525 250 486 270 L 418 297 Q 449 312 470 338 Q 488 398 510 451 L 543 518 L 543 222 Z',
    upper_back:
      'M 470 339 Q 439 330 417 360 Q 402 383 420 414 Q 451 438 485 427 L 503 451 Q 488 390 470 339 Z',
    lats:
      'M 418 423 Q 452 435 485 424 Q 505 468 535 514 Q 509 557 482 602 Q 462 625 441 617 Q 447 570 432 525 Q 415 476 418 423 Z',
    lower_back:
      'M 538 513 Q 527 560 496 601 Q 483 620 505 640 L 537 667 Z',
    rear_delts:
      'M 420 306 Q 373 299 359 341 Q 345 376 355 417 Q 377 390 405 378 Q 430 345 467 331 Q 443 316 420 306 Z',
    side_delts:
      'M 414 307 Q 372 306 353 350 Q 345 387 355 415 L 377 395 Q 366 355 414 307 Z',
    triceps:
      'M 396 385 Q 357 402 346 444 Q 333 494 349 538 Q 359 553 374 532 Q 405 495 416 447 Q 422 413 406 393 Z',
    forearms:
      'M 344 536 Q 318 554 311 606 L 304 710 L 331 713 Q 343 673 369 624 Q 390 578 373 552 Q 355 577 344 536 Z',
    glutes:
      'M 444 623 Q 490 613 521 651 Q 542 682 540 723 Q 535 771 498 785 Q 450 801 422 774 Q 403 750 421 696 Q 429 645 444 623 Z',
    hamstrings:
      'M 441 781 Q 472 795 503 782 Q 536 771 533 826 Q 529 895 513 961 Q 498 991 472 1010 Q 452 980 441 959 Q 419 939 411 898 Q 398 839 414 800 Z',
    calves:
      'M 448 1005 Q 426 1033 413 1084 Q 402 1130 420 1166 Q 434 1190 454 1171 Q 464 1152 462 1117 Q 467 1160 481 1178 Q 498 1190 505 1156 Q 516 1108 499 1062 Q 489 1029 472 1004 Q 462 1024 448 1005 Z',
  },
};

const NAMES = {
  chest: 'Chest',
  upper_chest: 'Upper chest',
  lower_chest: 'Lower chest',
  front_delts: 'Front deltoids',
  side_delts: 'Side deltoids',
  rear_delts: 'Rear deltoids',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abdominals',
  obliques: 'Obliques',
  quads: 'Quadriceps',
  tibialis: 'Tibialis anterior',
  traps: 'Trapezius',
  upper_back: 'Upper back',
  lats: 'Latissimus dorsi',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

const LOWER = new Set(['quads', 'glutes', 'hamstrings', 'calves', 'tibialis']);
const COLORS = { primary: '#f43f5e', secondary: '#fbbf24' };

// Ordered granular rule matcher inspecting exercise.name then falling back to primary_muscle
const RULES = [
  [/rear delt|reverse (pec|fly)|face pull/, ['rear_delts', 'upper_back'], ['traps']],
  [/wrist curl|reverse wrist|reverse\s+(?:barbell\s+|dumbbell\s+|ez[- ]bar\s+|cable\s+)?curls?|forearm|dead hang/, ['forearms'], []],
  [/leg extension|quadriceps|\bquads?\b/, ['quads'], []],
  [/leg curl|hamstring curl|\bhamstrings?\b/, ['hamstrings'], []],
  [/calf|calves/, ['calves'], []],
  [/tibialis|toe raise/, ['tibialis'], []],
  [/romanian|\brdl\b|stiff.leg deadlift/, ['hamstrings', 'glutes'], ['lower_back']],
  [/deadlift/, ['glutes', 'hamstrings'], ['quads', 'lower_back', 'forearms', 'traps']],
  [/squat|leg press|lunge|bulgarian|split squat|step.up/, ['quads', 'glutes'], ['hamstrings']],
  [/hip thrust|glute bridge|\bglutes?\b/, ['glutes'], ['hamstrings']],
  [/hyperextension|back extension|lower back/, ['lower_back'], ['glutes', 'hamstrings']],
  [/woodchop|side plank|oblique/, ['obliques'], ['abs']],
  [/crunch|plank|leg raise|hanging knee|ab.?wheel|rollout|abdominals|\babs\b|\bcore\b/, ['abs'], []],
  [/pullover/, ['lats'], ['chest', 'triceps']],
  [/incline.*(press|bench|fly|chest)/, ['upper_chest'], ['front_delts', 'triceps']],
  [/decline.*(press|bench|fly|chest)|high.to.low.*fly/, ['lower_chest'], ['front_delts']],
  [/\bdips?\b/, ['chest', 'triceps'], ['front_delts']],
  [/bench|chest press|push.up/, ['chest'], ['front_delts', 'triceps']],
  [/pec deck|chest fly|cable fly|\bfly\b/, ['chest'], ['front_delts']],
  [/upper back|rhomboid/, ['upper_back', 'traps'], []],
  [/shrug|trapezius|\btraps\b/, ['traps'], []],
  [/pulldown|pull.up|chin.up/, ['lats'], ['biceps', 'upper_back']],
  [/\brow\b|\brows\b/, ['upper_back', 'lats'], ['biceps', 'rear_delts']],
  [/lateral raise|side delt/, ['side_delts'], []],
  [/front raise|front delt/, ['front_delts'], []],
  [/shoulder press|overhead press|military press/, ['front_delts', 'side_delts'], ['triceps']],
  [/tricep|pushdown|skull.?crusher|overhead.*extension/, ['triceps'], []],
  [/curl|biceps/, ['biceps'], ['forearms']],
  [/\bchest\b|pectoral/, ['chest'], []],
  [/\blats?\b|latissimus/, ['lats'], []],
  [/\bback\b/, ['upper_back', 'lats'], []],
  [/shoulder|deltoid/, ['front_delts', 'side_delts', 'rear_delts'], []],
  [/\blegs?\b/, ['quads', 'hamstrings', 'glutes'], []],
  [/treadmill|incline walk|walking|running|cycling|cardio/, ['quads', 'calves'], ['hamstrings', 'glutes']],
];

function slugifyExercise(name) {
  return String(name || 'exercise')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function getMotionProfile(name) {
  const n = String(name || '').toLowerCase();
  if (n.includes('calf') || n.includes('calves') || n.includes('tibialis')) {
    return {
      pattern: 'extend',
      variant: 'calf',
      cue: 'Control the bottom stretch for 1 full second; drive high onto the balls of your feet and squeeze at the top.',
    };
  }
  if (n.includes('leg extension')) {
    return {
      pattern: 'extend',
      variant: 'quad',
      cue: 'Keep hips anchored into the seat; extend smoothly to full knee lockout and pause briefly at peak quad tension.',
    };
  }
  if (n.includes('tricep') || n.includes('pushdown') || n.includes('skull') || n.includes('overhead extension')) {
    return {
      pattern: 'extend',
      variant: 'triceps',
      cue: 'Pin upper arms tightly to your torso; extend forearms smoothly to full lockout without flaring elbows.',
    };
  }
  if (n.includes('incline') && (n.includes('press') || n.includes('bench') || n.includes('fly'))) {
    return {
      pattern: 'press',
      variant: 'incline',
      cue: 'Set bench to 30°, tuck shoulder blades back and down, and press in a slight arc above the upper chest.',
    };
  }
  if (n.includes('bench') || n.includes('press') || n.includes('fly') || n.includes('push') || n.includes('dip')) {
    return {
      pattern: 'press',
      variant: 'flat',
      cue: 'Retract scapulae, lower under 2–3s control to chest level, and drive powerfully without locking elbows aggressively.',
    };
  }
  if (n.includes('pullover')) {
    return {
      pattern: 'pull',
      variant: 'pullover',
      cue: 'Keep a slight soft bend in elbows, sweep overhead for a deep lat stretch, and pull down toward the hips.',
    };
  }
  if (n.includes('pulldown') || n.includes('pull') || n.includes('row') || n.includes('shrug')) {
    return {
      pattern: 'pull',
      variant: 'pull',
      cue: 'Initiate every rep by depressing and retracting your shoulder blades; drive elbows back/down and pause at contraction.',
    };
  }
  if (n.includes('curl')) {
    return {
      pattern: 'curl',
      variant: 'curl',
      cue: 'Lock elbows at your sides; curl cleanly toward shoulders without torso swing and lower slowly.',
    };
  }
  if (
    n.includes('squat') ||
    n.includes('leg press') ||
    n.includes('leg curl') ||
    n.includes('lunge') ||
    n.includes('deadlift') ||
    n.includes('rdl') ||
    n.includes('hip thrust') ||
    n.includes('hyperextension')
  ) {
    return {
      pattern: 'hinge',
      variant: 'hinge',
      cue: 'Brace your core, keep spine neutral, track knees over toes, and drive smoothly through mid-foot.',
    };
  }
  if (n.includes('crunch') || n.includes('plank') || n.includes('leg raise') || n.includes('woodchop') || n.includes('ab')) {
    return {
      pattern: 'core',
      variant: 'core',
      cue: 'Exhale forcefully as you flex the spine or raise the legs; keep pelvis posteriorly tilted to isolate abs.',
    };
  }
  return {
    pattern: 'general',
    variant: 'general',
    cue: 'Maintain steady tempo, strict joint alignment, and full controlled range of motion.',
  };
}

const MAJOR_FRONT = new Set(['chest', 'upper_chest', 'lower_chest', 'quads', 'abs', 'obliques']);
const MAJOR_BACK = new Set(['lats', 'upper_back', 'lower_back', 'glutes', 'hamstrings', 'calves', 'traps']);

export function resolveExerciseTargets(exercise) {
  const name = String(exercise?.name || '').toLowerCase().replace(/[_–—-]/g, ' ');
  const raw = String(exercise?.primary_muscle || '').toLowerCase().replace(/[_–—-]/g, ' ');
  const rule = RULES.find(([re]) => re.test(name)) || RULES.find(([re]) => re.test(raw));
  const primary = rule?.[1] || [];
  const secondary = (rule?.[2] || []).filter((key) => !primary.includes(key));
  const keys = [...primary, ...secondary];

  const primaryFront = primary.some((key) => MUSCLES.front[key]);
  const primaryBack = primary.some((key) => MUSCLES.back[key]);
  const front = keys.some((key) => MUSCLES.front[key]);
  const back = keys.some((key) => MUSCLES.back[key]);

  // Trigger side-by-side Front + Back ONLY when:
  // 1) Primary targets sit on both sides (e.g. Squats, Leg Press, Dips, Treadmill), OR
  // 2) Exercise crosses major opposing anterior/posterior groups (e.g. Lat Pullover: lats + chest; Deadlift: glutes/hams + quads)
  const crossesMajorOpposite =
    (primaryBack && secondary.some((k) => MAJOR_FRONT.has(k))) ||
    (primaryFront && secondary.some((k) => MAJOR_BACK.has(k)));
  const bothSides = (primaryFront && primaryBack) || crossesMajorOpposite;

  const lower = keys.some((key) => LOWER.has(key));
  const upper = keys.some((key) => !LOWER.has(key) && key !== 'lower_back');
  const calfOnly = keys.length > 0 && keys.every((key) => ['calves', 'tibialis'].includes(key));
  const camera = !keys.length || (lower && upper) ? 'full' : calfOnly ? 'calves' : lower ? 'lower' : 'upper';

  return {
    primary,
    secondary,
    defaultView: primaryFront ? 'front' : primaryBack ? 'back' : front || !back ? 'front' : 'back',
    bothSides,
    camera,
  };
}

function AnatomyPanel({ side, targets, cameraPreset, manualZoom, onMissing }) {
  const paths = MUSCLES[side];
  const [x, y, w, h] = cameraPreset.box;
  const zoom = Math.max(1, manualZoom);
  const viewBox = [x + (w - w / zoom) / 2, y + (h - h / zoom) / 2, w / zoom, h / zoom].join(' ');
  const regions = [
    ...targets.secondary.map((key) => [key, 'secondary']),
    ...targets.primary.map((key) => [key, 'primary']),
  ].filter(([key]) => paths[key]);

  return (
    <div className="min-w-0 rounded-2xl bg-[#0b111c] border border-slate-700/60 overflow-hidden flex flex-col items-center">
      <div className="text-xs font-medium text-slate-400 pt-3">{side === 'front' ? 'Front' : 'Back'}</div>
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        className="w-full block"
        style={{ aspectRatio: w / h, maxHeight: 360 }}
        role="img"
        aria-label={`${side} muscle anatomy`}
      >
        <image href={`/anatomy/body-${side}.png`} x="0" y="0" width="1086" height="1448" onError={onMissing} />
        {regions.map(([key, role]) => (
          <g key={key} fill={COLORS[role]} fillOpacity=".70">
            <path d={paths[key]} />
            <path d={paths[key]} transform="translate(1086 0) scale(-1 1)" />
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap justify-center gap-1.5 px-2 pb-3">
        {regions.map(([key, role]) => (
          <span key={key} className="text-[10px] rounded px-1.5 py-1 bg-slate-800 text-slate-200">
            <span style={{ color: COLORS[role] }}>● </span>
            {NAMES[key]}
          </span>
        ))}
        {!regions.length && <span className="text-xs text-slate-500">No mapped target on this view</span>}
      </div>
    </div>
  );
}

function ExerciseAnimationCard({ exerciseName, targets }) {
  const [videoFailed, setVideoFailed] = useState(false);
  const slug = slugifyExercise(exerciseName);
  const motion = useMemo(() => getMotionProfile(exerciseName), [exerciseName]);

  useEffect(() => {
    setVideoFailed(false);
  }, [exerciseName]);

  const primaryNames = (targets.primary || []).map((k) => NAMES[k] || k);
  const secondaryNames = (targets.secondary || []).map((k) => NAMES[k] || k);

  return (
    <div className="rounded-2xl bg-[#0b111c] border border-slate-700/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Film size={15} className="text-rose-400" />
          <span className="text-sm font-bold text-slate-100">
            {exerciseName || 'Exercise'} — Form &amp; Target Guide
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {primaryNames.map((label) => (
            <span
              key={`p-${label}`}
              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/20 text-rose-200 border border-rose-500/40"
            >
              Hits {label}
            </span>
          ))}
          {secondaryNames.map((label) => (
            <span
              key={`s-${label}`}
              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-200 border border-amber-500/40"
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className="relative h-52 rounded-xl bg-black/75 border border-slate-800 overflow-hidden flex items-center justify-center">
        {!videoFailed ? (
          <video
            key={slug}
            src={`/exercises/${slug}.mp4`}
            autoPlay
            loop
            muted
            playsInline
            controls
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <svg viewBox="0 0 320 140" className="w-full h-full" role="img" aria-label={`Animated ${motion.pattern} movement guide`}>
            <line x1="36" y1="116" x2="284" y2="116" stroke="#334155" strokeWidth="2" />

            {/* PRESS PATTERN (Bench / Incline / Shoulder Press) */}
            {motion.pattern === 'press' && (
              <g>
                <rect
                  x="118"
                  y="82"
                  width="84"
                  height="10"
                  rx="4"
                  fill="#475569"
                  transform={motion.variant === 'incline' ? 'rotate(-18 160 87)' : undefined}
                />
                <circle cx="160" cy="70" r="8" fill="#64748b" />
                <g>
                  <line x1="78" y1="42" x2="242" y2="42" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
                  <circle cx="78" cy="42" r="10" fill="#fb7185" />
                  <circle cx="242" cy="42" r="10" fill="#fb7185" />
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 22; 0 -14; 0 22"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                </g>
              </g>
            )}

            {/* PULL PATTERN (Pulldown / Pullover / Row) */}
            {motion.pattern === 'pull' && (
              <g>
                <line x1="64" y1="22" x2="256" y2="22" stroke="#334155" strokeWidth="3" />
                <path d="M 160 22 L 160 52" stroke="#64748b" strokeWidth="2" strokeDasharray="3 3" />
                <g>
                  <line x1="88" y1="46" x2="232" y2="46" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
                  <circle cx="122" cy="46" r="4" fill="#fbbf24" />
                  <circle cx="198" cy="46" r="4" fill="#fbbf24" />
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 -16; 0 32; 0 -16"
                    dur="2.3s"
                    repeatCount="indefinite"
                  />
                </g>
                <circle cx="160" cy="96" r="7" fill="#fbbf24" fillOpacity="0.6" />
              </g>
            )}

            {/* CURL PATTERN (Biceps / Preacher / Hammer / Wrist Curls) */}
            {motion.pattern === 'curl' && (
              <g>
                <path d="M 122 30 L 122 76" stroke="#64748b" strokeWidth="8" strokeLinecap="round" />
                <circle cx="122" cy="76" r="6" fill="#94a3b8" />
                <g>
                  <line x1="122" y1="76" x2="178" y2="76" stroke="#f43f5e" strokeWidth="7" strokeLinecap="round" />
                  <circle cx="182" cy="76" r="9" fill="#fb7185" />
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    values="42 122 76; -58 122 76; 42 122 76"
                    dur="2.2s"
                    repeatCount="indefinite"
                  />
                </g>
                <path d="M 178 44 Q 204 72 172 104" fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 3" />
              </g>
            )}

            {/* EXTEND PATTERN (Triceps / Leg Extension / Calf Raise) */}
            {motion.pattern === 'extend' && (
              <g>
                <path d="M 118 42 L 160 42" stroke="#64748b" strokeWidth="8" strokeLinecap="round" />
                <circle cx="160" cy="42" r="6" fill="#94a3b8" />
                <g>
                  <line x1="160" y1="42" x2="160" y2="92" stroke="#f43f5e" strokeWidth="7" strokeLinecap="round" />
                  <circle cx="160" cy="96" r="9" fill="#fb7185" />
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    values="10 160 42; -78 160 42; 10 160 42"
                    dur="2.2s"
                    repeatCount="indefinite"
                  />
                </g>
              </g>
            )}

            {/* HINGE / SQUAT PATTERN (Squats / Leg Press / Deadlift / RDL) */}
            {motion.pattern === 'hinge' && (
              <g>
                <g>
                  <circle cx="160" cy="34" r="9" fill="#94a3b8" />
                  <line x1="126" y1="46" x2="194" y2="46" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
                  <circle cx="126" cy="46" r="8" fill="#fb7185" />
                  <circle cx="194" cy="46" r="8" fill="#fb7185" />
                  <line x1="160" y1="46" x2="160" y2="82" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 0; 0 26; 0 0"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                </g>
                <line x1="145" y1="112" x2="175" y2="112" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
              </g>
            )}

            {/* CORE / GENERAL PATTERN */}
            {(motion.pattern === 'core' || motion.pattern === 'general') && (
              <g>
                <circle cx="160" cy="38" r="11" fill="#94a3b8" />
                <line x1="160" y1="49" x2="160" y2="96" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
                <circle cx="160" cy="70" r="12" fill="#f43f5e" fillOpacity="0.45">
                  <animate attributeName="r" values="9;17;9" dur="2s" repeatCount="indefinite" />
                </circle>
              </g>
            )}

            <text x="160" y="132" textAnchor="middle" fill="#64748b" fontSize="9.5">
              Save frontend/public/exercises/{slug}.mp4 to load video
            </text>
          </svg>
        )}
        <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950/80 text-[10px] text-slate-300 border border-slate-700/70">
          <Play size={10} /> {videoFailed ? `Fallback · ${slug}.mp4` : 'MP4 Auto-loop'}
        </span>
      </div>

      <p className="text-xs text-slate-400">{motion.cue}</p>
    </div>
  );
}

export default function FitnessStudioView({
  exercises = [],
  sessions = [],
  selectedSessionDetail,
  onSelectSession,
  onAddExerciseToSession,
  onCompleteSession,
  onDeleteSession,
  onOpenReschedule,
  isSubmitting,
}) {
  const safeExercises = Array.isArray(exercises) ? exercises : [];
  const safeSessions = Array.isArray(sessions) ? sessions : [];

  const [exerciseId, setExerciseId] = useState(() => safeExercises[0]?.id || '');
  const [setsCount, setSetsCount] = useState(4);
  const [repsCount, setRepsCount] = useState(10);
  const [weightVal, setWeightVal] = useState(84);
  const [unit, setUnit] = useState('kg');

  // Focus selection tracks whether user is inspecting a dropdown exercise or a logged card
  const [focusOverride, setFocusOverride] = useState(null); // { id, name, primary_muscle } | null
  const [sideMode, setSideMode] = useState('auto'); // 'auto' | 'front' | 'back' | 'both'
  const [cameraKey, setCameraKey] = useState('auto');
  const [manualZoom, setManualZoom] = useState(1);
  const [missingAsset, setMissingAsset] = useState(false);

  const activeExerciseId = exerciseId || safeExercises[0]?.id || '';
  const selectedExercise = useMemo(
    () => safeExercises.find((ex) => String(ex.id) === String(activeExerciseId)) || null,
    [safeExercises, activeExerciseId]
  );

  const activeSets = Array.isArray(selectedSessionDetail?.sets) ? selectedSessionDetail.sets : [];

  const groupedExercises = useMemo(() => {
    const map = new Map();
    for (const s of activeSets) {
      const key = s.exercise_id;
      if (!map.has(key)) {
        map.set(key, {
          exercise_id: key,
          name: s.exercise_name || `Exercise #${key}`,
          primary_muscle: s.primary_muscle,
          targets: resolveExerciseTargets({ name: s.exercise_name, primary_muscle: s.primary_muscle }),
          sets: [],
        });
      }
      map.get(key).sets.push(s);
    }
    return Array.from(map.values());
  }, [activeSets]);

  const latestLogged = groupedExercises.length > 0 ? groupedExercises[groupedExercises.length - 1] : null;

  // Priority: explicit user click/dropdown focus > latest logged exercise > initial dropdown item
  const activeFocusedObj = useMemo(() => {
    if (focusOverride) return focusOverride;
    if (latestLogged) return latestLogged;
    return selectedExercise;
  }, [focusOverride, latestLogged, selectedExercise]);

  const activeExerciseName = activeFocusedObj?.name || 'Exercise';

  const activeTargets = useMemo(() => {
    if (activeFocusedObj?.targets) return activeFocusedObj.targets;
    return resolveExerciseTargets(activeFocusedObj);
  }, [activeFocusedObj]);

  const effectiveCamera =
    cameraKey === 'auto'
      ? CAMERA_PRESETS[activeTargets.camera || 'full'] || CAMERA_PRESETS.full
      : CAMERA_PRESETS[cameraKey] || CAMERA_PRESETS.full;

  const showBoth = sideMode === 'both' || (sideMode === 'auto' && activeTargets.bothSides);
  const singleSide =
    sideMode === 'front' || sideMode === 'back' ? sideMode : activeTargets.defaultView || 'front';

  const totalVolume = useMemo(
    () =>
      activeSets.reduce(
        (sum, s) => sum + (parseFloat(s.weight_kg) || 0) * (parseInt(s.reps, 10) || 0),
        0
      ),
    [activeSets]
  );

  const currentSession =
    safeSessions.find((s) => s.id === selectedSessionDetail?.id) || safeSessions[0] || null;

  const handleExerciseDropdownChange = (newId) => {
    setExerciseId(newId);
    const chosen = safeExercises.find((ex) => String(ex.id) === String(newId)) || null;
    if (chosen) {
      setFocusOverride({
        id: chosen.id,
        name: chosen.name,
        primary_muscle: chosen.primary_muscle,
      });
    }
    setSideMode('auto');
    setCameraKey('auto');
    setManualZoom(1);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!activeExerciseId) return;
    const numericWeight = parseFloat(weightVal) || 0;
    const normalizedKg = unit === 'lbs' ? Number((numericWeight * 0.45359237).toFixed(2)) : numericWeight;

    if (selectedExercise) {
      setFocusOverride({
        id: selectedExercise.id,
        name: selectedExercise.name,
        primary_muscle: selectedExercise.primary_muscle,
      });
    }

    await onAddExerciseToSession({
      exercise_id: parseInt(activeExerciseId, 10),
      sets: Math.max(1, parseInt(setsCount, 10) || 1),
      reps: Math.max(1, parseInt(repsCount, 10) || 1),
      weight_kg: normalizedKg,
      unit,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left: Today's Gym Log */}
      <GlassCard className="lg:col-span-6 bg-[#141C2B]/95 border-slate-700/70 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-100">Today&apos;s Gym Log</h3>
          {safeSessions.length > 1 ? (
            <select
              aria-label="Select workout session"
              value={currentSession?.id || ''}
              onChange={(e) => {
                setFocusOverride(null);
                onSelectSession?.(parseInt(e.target.value, 10));
              }}
              className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-800/90 text-slate-200 border border-slate-600/60"
            >
              {safeSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.status})
                </option>
              ))}
            </select>
          ) : (
            <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-800/80 text-slate-300 border border-slate-600/60">
              {currentSession?.title || 'Gym Log & Input'}
            </span>
          )}
        </div>

        <form onSubmit={handleAddSubmit} className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/60 space-y-3">
          <div className="grid grid-cols-12 gap-2.5 items-end">
            <div className="col-span-12 sm:col-span-5">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Exercise</label>
              <select
                aria-label="Exercise selector"
                value={activeExerciseId}
                onChange={(e) => handleExerciseDropdownChange(e.target.value)}
                className="w-full bg-slate-800 text-white text-sm px-3 py-2 rounded-lg border border-slate-600/70"
              >
                {safeExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-4 sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Sets</label>
              <input
                type="number"
                min="1"
                value={setsCount}
                onChange={(e) => setSetsCount(e.target.value)}
                className="w-full bg-slate-800 text-white text-sm px-2.5 py-2 rounded-lg border border-slate-600/70"
              />
            </div>
            <div className="col-span-4 sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Reps</label>
              <input
                type="number"
                min="1"
                value={repsCount}
                onChange={(e) => setRepsCount(e.target.value)}
                className="w-full bg-slate-800 text-white text-sm px-2.5 py-2 rounded-lg border border-slate-600/70"
              />
            </div>
            <div className="col-span-4 sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Weight {unit === 'lbs' && weightVal ? `(≈ ${(parseFloat(weightVal) * 0.45359237).toFixed(1)} kg)` : ''}
              </label>
              <div className="flex items-center bg-slate-800 rounded-lg border border-slate-600/70 overflow-hidden">
                <input
                  type="number"
                  step="0.5"
                  value={weightVal}
                  onChange={(e) => setWeightVal(e.target.value)}
                  className="w-full bg-transparent text-white text-sm px-2.5 py-2 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setUnit((u) => (u === 'kg' ? 'lbs' : 'kg'))}
                  className="px-2 text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  {unit}
                </button>
              </div>
            </div>
          </div>

          <GlassButton type="submit" variant="secondary" size="sm" icon={Plus} disabled={isSubmitting || !activeExerciseId}>
            Add Exercise
          </GlassButton>
        </form>

        <div className="space-y-2.5">
          {groupedExercises.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-900/50 border border-dashed border-slate-700/70 text-center text-xs text-slate-400">
              No exercises logged for this date yet. Select an exercise above to preview targeted muscles and add sets.
            </div>
          ) : (
            groupedExercises.map((grp, idx) => {
              const first = grp.sets[0] || {};
              const isFocused =
                activeFocusedObj &&
                ((activeFocusedObj.exercise_id && String(activeFocusedObj.exercise_id) === String(grp.exercise_id)) ||
                  activeFocusedObj.name === grp.name);

              return (
                <button
                  key={grp.exercise_id}
                  type="button"
                  onClick={() => {
                    setFocusOverride(grp);
                    setSideMode('auto');
                    setCameraKey('auto');
                    setManualZoom(1);
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition cursor-pointer space-y-1.5 ${
                    isFocused
                      ? 'bg-rose-500/[.09] border-rose-500/60 shadow-sm shadow-rose-500/10'
                      : 'bg-slate-900/75 border-slate-700/60 hover:border-slate-500/70'
                  }`}
                >
                  <div className="flex items-baseline justify-between">
                    <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <span className="text-slate-400">{idx + 1}.</span>
                      <span>{grp.name}</span>
                      {isFocused && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                          <Target size={10} /> Focused
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">{grp.sets.length} sets</span>
                  </div>
                  <div className="text-xs text-slate-400 pl-5">
                    {grp.sets.length} sets × {first.reps || 0} reps ({first.weight_kg || 0} kg)
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400">Session Summary:</div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-200 font-semibold">
              <span>{currentSession?.title || 'No Active Session'}</span>
              <span className="text-slate-600">|</span>
              <span>Total Volume: {Math.round(totalVolume).toLocaleString('en-IN')} kg</span>
              <span className="text-slate-600">|</span>
              <span>{activeSets.length} Sets</span>
              <span className="text-slate-600">|</span>
              <span>{currentSession?.duration_minutes || 45} Mins</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Clock size={12} />
              <span>Status: {currentSession?.status || 'planned'}</span>
            </div>
          </div>
          {currentSession && (
            <div className="flex items-center gap-1.5">
              {currentSession.status === 'planned' && (
                <>
                  <GlassButton variant="primary" size="sm" icon={CheckCircle2} onClick={() => onCompleteSession(currentSession)}>
                    Complete
                  </GlassButton>
                  <button
                    type="button"
                    onClick={() => onOpenReschedule(currentSession.id)}
                    className="p-2 rounded-lg bg-slate-800 text-slate-300 border border-slate-600/60 hover:text-white cursor-pointer"
                    title="Reschedule session"
                  >
                    <Calendar size={14} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onDeleteSession(currentSession.id)}
                className="p-2 rounded-lg bg-slate-800 text-slate-400 border border-slate-600/60 hover:text-rose-400 cursor-pointer"
                title="Delete session"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Right: Muscle Anatomy + Exercise Animation */}
      <GlassCard className="lg:col-span-6 bg-[#141C2B]/95 border-slate-700/70 p-5 flex flex-col justify-between space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-100">Muscle Anatomy</h3>
            <p className="text-[11px] text-slate-400">Target focus: {activeExerciseName}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Anatomy view"
              value={sideMode}
              onChange={(e) => setSideMode(e.target.value)}
              className="bg-slate-800 text-slate-200 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-600/70"
            >
              <option value="auto">Auto view</option>
              <option value="front">Front</option>
              <option value="back">Back</option>
              <option value="both">Front + Back</option>
            </select>
            <select
              aria-label="Anatomy crop"
              value={cameraKey}
              onChange={(e) => setCameraKey(e.target.value)}
              className="bg-slate-800 text-slate-200 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-600/70"
            >
              <option value="auto">{effectiveCamera.label}</option>
              <option value="upper">Head → Mid</option>
              <option value="lower">Mid → Toes</option>
              <option value="calves">Calves</option>
              <option value="full">Full Body</option>
            </select>
            <button
              type="button"
              onClick={() => setManualZoom((z) => (z >= 1.3 ? 1 : +(z + 0.15).toFixed(2)))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 border border-slate-600/70 hover:text-white cursor-pointer"
            >
              {manualZoom > 1 ? <ZoomOut size={13} /> : <ZoomIn size={13} />} Zoom ({manualZoom}×)
            </button>
          </div>
        </div>

        {missingAsset ? (
          <div className="min-h-[450px] rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-xs text-slate-400">
            Place <code className="text-sky-300 mx-1">body-front.png</code> and{' '}
            <code className="text-sky-300 mx-1">body-back.png</code> in{' '}
            <code className="text-sky-300 mx-1">frontend/public/anatomy/</code>.
          </div>
        ) : showBoth ? (
          <div className="grid grid-cols-2 gap-2">
            <AnatomyPanel
              side="front"
              targets={activeTargets}
              cameraPreset={effectiveCamera}
              manualZoom={manualZoom}
              onMissing={() => setMissingAsset(true)}
            />
            <AnatomyPanel
              side="back"
              targets={activeTargets}
              cameraPreset={effectiveCamera}
              manualZoom={manualZoom}
              onMissing={() => setMissingAsset(true)}
            />
          </div>
        ) : (
          <AnatomyPanel
            side={singleSide}
            targets={activeTargets}
            cameraPreset={effectiveCamera}
            manualZoom={manualZoom}
            onMissing={() => setMissingAsset(true)}
          />
        )}

        <ExerciseAnimationCard exerciseName={activeExerciseName} targets={activeTargets} />

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Primary ({activeTargets.primary.map((k) => NAMES[k]).join(', ') || 'None mapped'}) - Red
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            Secondary ({activeTargets.secondary.map((k) => NAMES[k]).join(', ') || 'None'}) - Amber
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
            Other muscles - Slate Gray
          </span>
        </div>
      </GlassCard>
    </div>
  );
}

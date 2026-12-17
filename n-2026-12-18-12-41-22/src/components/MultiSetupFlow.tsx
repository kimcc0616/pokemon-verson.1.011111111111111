import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Dices, Sparkles, Star, Swords, X } from 'lucide-react';
import {
  PROTAGONISTS,
  RATE_UP_CANDIDATES,
  type JohtoTowerEventData,
  type RateUpTier,
  generateMultiDraft,
  getRouletteCandidates,
  tryBuildArceusCreationForDraft,
  tryBuildJohtoTowerForDraft,
} from '../data/multiData';
import {
  BIRD_TRIO_IDS,
  ETERNATUS_ID,
  KELDEO_ID,
  TC,
  createEnamorusTherian,
  createEternatus,
  createKeldeo,
  createMew,
  createMewtwo,
  getCanonicalSpeciesId,
  hasAllLegendaryBirds,
  hasForcesIncarnateTrio,
  hasSwordsOfJusticeSynergy,
  hasZacianZamazentaSynergy,
  rollShiny,
  transformForceMonToTherian,
} from '../data/pokemonData';
import type {
  DraftCategory,
  MultiPhase,
  MultiPlayerSetup,
  MultiSaveSlotMap,
  Pokemon,
  ProtagonistMeta,
  SaveSlotId,
} from '../types/battle';
import { hasAnyMultiSavedSlot } from '../utils/saveGame';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';
import { ArceusCreationOverlay, type ArceusCreationEventData } from './ArceusCreationOverlay';
import { EternatusEventOverlay, type EternatusEventData } from './EternatusEventOverlay';
import { ForcesOfNatureOverlay } from './ForcesOfNatureOverlay';
import { JohtoTowerEventOverlay } from './JohtoTowerEventOverlay';
import { KeldeoEventOverlay, type KeldeoEventData } from './KeldeoEventOverlay';
import { MultiProtagonistSprite } from './MultiProtagonistSprite';
import { OriginGeneEventOverlay, type OriginGeneEventData } from './OriginGeneEventOverlay';
import { SaveResumeModal } from './SaveResumeModal';
import { SynergyModal } from './SynergyModal';

interface MultiSetupFlowProps {
  initialPhase?: MultiPhase;
  initialP1?: MultiPlayerSetup;
  initialP2?: MultiPlayerSetup;
  multiSaveSlots?: MultiSaveSlotMap;
  onLoadMultiSlot?: (slot: SaveSlotId) => void;
  onDeleteMultiSlot?: (slot: SaveSlotId) => void;
  onStartBattle: (p1: MultiPlayerSetup, p2: MultiPlayerSetup) => void;
  onExitToSingle: () => void;
}

const MiniMonSprite: React.FC<{ mon: Pokemon; size?: number }> = ({
  mon,
  size = 48,
}) => {
  const urls = useMemo(
    () => buildFrontAnimatedUrls(mon.id, mon.sd, Boolean(mon.shiny)),
    [mon.id, mon.sd, mon.shiny]
  );

  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny]);

  if (step >= urls.length) {
    return (
      <div
        className="flex items-center justify-center text-2xl shrink-0"
        style={{ width: size, height: size }}
      >
        {mon.em}
      </div>
    );
  }

  return (
    <img
      src={urls[step]}
      alt={mon.nm}
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => s + 1)}
      style={{ width: size, height: size }}
      className="object-contain [image-rendering:pixelated] drop-shadow-[0_3px_5px_rgba(0,0,0,0.6)] shrink-0"
    />
  );
};

const CATEGORY_META: Record<
  DraftCategory,
  { label: string; badgeCls: string; borderCls: string }
> = {
  NORMAL: {
    label: '일반 포켓몬',
    badgeCls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    borderCls: 'border-slate-700/90',
  },
  LEGENDARY: {
    label: '전설&환상',
    badgeCls: 'bg-amber-500/20 text-amber-200 border-amber-400/60',
    borderCls: 'border-amber-500/45',
  },
  MYTHICAL: {
    label: '전설&환상 (초전설·환상)',
    badgeCls: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/70',
    borderCls: 'border-fuchsia-500/55',
  },
};

const TIER_META: Record<RateUpTier, { label: string; badgeCls: string }> = {
  SUB_LEGENDARY: {
    label: '준전설',
    badgeCls: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
  },
  HIGH_LEGENDARY: {
    label: '초전설',
    badgeCls: 'bg-amber-500/20 text-amber-200 border-amber-400/60',
  },
  MYTHICAL: {
    label: '환상',
    badgeCls: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/70',
  },
};

const SLOT_CATEGORIES: DraftCategory[] = [
  'NORMAL',
  'NORMAL',
  'NORMAL',
  'LEGENDARY',
  'LEGENDARY',
  'MYTHICAL',
];

interface QueuedArceusEvent {
  slot: 1 | 2;
  ownerLabel: string;
  event: ArceusCreationEventData;
  nextDraft: MultiPlayerSetup['draft'];
}

interface QueuedForcesEvent {
  slot: 1 | 2;
  ownerLabel: string;
}

interface QueuedJohtoEvent {
  slot: 1 | 2;
  ownerLabel: string;
  event: JohtoTowerEventData;
  nextDraft: MultiPlayerSetup['draft'];
}

interface QueuedOriginGeneEvent {
  slot: 1 | 2;
  ownerLabel: string;
  event: OriginGeneEventData;
}

interface QueuedEternatusEvent {
  slot: 1 | 2;
  ownerLabel: string;
  event: EternatusEventData;
}

interface QueuedKeldeoEvent {
  slot: 1 | 2;
  ownerLabel: string;
  event: KeldeoEventData;
}

export const MultiSetupFlow: React.FC<MultiSetupFlowProps> = ({
  initialPhase = 'CHAR_P1',
  initialP1,
  initialP2,
  multiSaveSlots = {},
  onLoadMultiSlot,
  onDeleteMultiSlot,
  onStartBattle,
  onExitToSingle,
}) => {
  const [phase, setPhase] = useState<MultiPhase>(initialPhase);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [genFilter, setGenFilter] = useState<number | 'ALL'>('ALL');

  const [p1, setP1] = useState<MultiPlayerSetup>(
    () =>
      initialP1 ?? {
        slot: 1,
        character: null,
        name: '',
        nameConfirmed: false,
        rateUpIds: [],
        draft: [],
        ready: false,
      }
  );
  const [p2, setP2] = useState<MultiPlayerSetup>(
    () =>
      initialP2 ?? {
        slot: 2,
        character: null,
        name: '',
        nameConfirmed: false,
        rateUpIds: [],
        draft: [],
        ready: false,
      }
  );

  const [nameErr1, setNameErr1] = useState('');
  const [nameErr2, setNameErr2] = useState('');

  // Per-player Rate-Up selector modal state
  const [rateUpModalSlot, setRateUpModalSlot] = useState<1 | 2 | null>(null);
  const [rateUpTab, setRateUpTab] = useState<'ALL' | RateUpTier>('ALL');
  const [rateUpLimitWarn, setRateUpLimitWarn] = useState(false);
  const [synergyModalSlot, setSynergyModalSlot] = useState<1 | 2 | null>(null);

  // Multiplayer Arceus Creation Event queue (triggered if a player rolls 2+ Creation Trio)
  const [arceusQueue, setArceusQueue] = useState<QueuedArceusEvent[]>([]);
  // Multiplayer Forces of Nature Awakening queue (triggered if a player rolls Tornadus+Thundurus+Landorus)
  const [forcesQueue, setForcesQueue] = useState<QueuedForcesEvent[]>([]);
  // Multiplayer Johto Beast Trio Event queue (triggered if a player rolls Raikou+Entei+Suicune)
  const [johtoQueue, setJohtoQueue] = useState<QueuedJohtoEvent[]>([]);
  // Multiplayer Origin Gene Event queue (triggered if a player rolls Articuno+Moltres+Zapdos)
  const [originGeneQueue, setOriginGeneQueue] = useState<QueuedOriginGeneEvent[]>([]);
  // Multiplayer Eternatus Event queue (triggered if a player rolls Zacian+Zamazenta)
  const [eternatusQueue, setEternatusQueue] = useState<QueuedEternatusEvent[]>([]);
  // Multiplayer Keldeo Event queue (triggered if a player rolls Cobalion+Terrakion+Virizion)
  const [keldeoQueue, setKeldeoQueue] = useState<QueuedKeldeoEvent[]>([]);

  // Independent roulette animation state per player
  const [rouletteActive1, setRouletteActive1] = useState(false);
  const [lockedCount1, setLockedCount1] = useState(() =>
    initialP1?.draft.length ? initialP1.draft.length : 0
  );
  const [spinTick1, setSpinTick1] = useState(0);

  const [rouletteActive2, setRouletteActive2] = useState(false);
  const [lockedCount2, setLockedCount2] = useState(() =>
    initialP2?.draft.length ? initialP2.draft.length : 0
  );
  const [spinTick2, setSpinTick2] = useState(0);

  const roulettePoolMap = useMemo(
    () => ({
      NORMAL: getRouletteCandidates('NORMAL'),
      LEGENDARY: getRouletteCandidates('LEGENDARY'),
      MYTHICAL: getRouletteCandidates('MYTHICAL'),
    }),
    []
  );

  const p1Ref = useRef(p1);
  p1Ref.current = p1;
  const p2Ref = useRef(p2);
  p2Ref.current = p2;

  const enqueueArceusIfReady = (slot: 1 | 2): boolean => {
    const curPlayer = slot === 1 ? p1Ref.current : p2Ref.current;
    const rateUpIds = curPlayer.rateUpIds ?? [];
    const built = tryBuildArceusCreationForDraft(curPlayer.draft, rateUpIds);
    if (!built) return false;
    const ownerName = curPlayer.name.trim() || curPlayer.character?.name || `PLAYER ${slot}`;
    setArceusQueue((prev) => [
      ...prev,
      {
        slot,
        ownerLabel: `PLAYER ${slot} · ${ownerName}`,
        event: built.event,
        nextDraft: built.nextDraft,
      },
    ]);
    return true;
  };

  const enqueueForcesIfReady = (slot: 1 | 2): boolean => {
    const curPlayer = slot === 1 ? p1Ref.current : p2Ref.current;
    const party = curPlayer.draft.map((d) => d.mon);
    if (!hasForcesIncarnateTrio(party)) return false;
    const ownerName = curPlayer.name.trim() || curPlayer.character?.name || `PLAYER ${slot}`;
    setForcesQueue((prev) =>
      prev.some((q) => q.slot === slot)
        ? prev
        : [...prev, { slot, ownerLabel: `PLAYER ${slot} · ${ownerName}` }]
    );
    return true;
  };

  const enqueueJohtoIfReady = (slot: 1 | 2): boolean => {
    const curPlayer = slot === 1 ? p1Ref.current : p2Ref.current;
    const rateUpIds = curPlayer.rateUpIds ?? [];
    const built = tryBuildJohtoTowerForDraft(curPlayer.draft, rateUpIds);
    if (!built) return false;
    const ownerName = curPlayer.name.trim() || curPlayer.character?.name || `PLAYER ${slot}`;
    setJohtoQueue((prev) =>
      prev.some((q) => q.slot === slot)
        ? prev
        : [
            ...prev,
            {
              slot,
              ownerLabel: `PLAYER ${slot} · ${ownerName}`,
              event: built.event,
              nextDraft: built.nextDraft,
            },
          ]
    );
    return true;
  };

  const enqueueOriginGeneIfReady = (slot: 1 | 2): boolean => {
    const curPlayer = slot === 1 ? p1Ref.current : p2Ref.current;
    const party = curPlayer.draft.map((d) => d.mon);
    if (!hasAllLegendaryBirds(party)) return false;
    const hasMew = party.some((m) => getCanonicalSpeciesId(m.id) === 151);
    const hasMewtwo = party.some((m) => getCanonicalSpeciesId(m.id) === 150);
    if (hasMew && hasMewtwo) return false;

    const birdMap = new Map<number, Pokemon>();
    for (const m of party) {
      const cid = getCanonicalSpeciesId(m.id);
      if ((BIRD_TRIO_IDS as readonly number[]).includes(cid) && !birdMap.has(cid)) {
        birdMap.set(cid, m);
      }
    }
    const birds = [144, 146, 145].map((id) => birdMap.get(id)).filter((m): m is Pokemon => Boolean(m));
    if (birds.length < 3) return false;

    const mew = party.find((m) => getCanonicalSpeciesId(m.id) === 151) ?? rollShiny(createMew());
    const mewtwo =
      party.find((m) => getCanonicalSpeciesId(m.id) === 150) ?? rollShiny(createMewtwo());
    const ownerName = curPlayer.name.trim() || curPlayer.character?.name || `PLAYER ${slot}`;
    setOriginGeneQueue((prev) =>
      prev.some((q) => q.slot === slot)
        ? prev
        : [
            ...prev,
            {
              slot,
              ownerLabel: `PLAYER ${slot} · ${ownerName}`,
              event: { birds, mew, mewtwo },
            },
          ]
    );
    return true;
  };

  const enqueueEternatusIfReady = (slot: 1 | 2): boolean => {
    const curPlayer = slot === 1 ? p1Ref.current : p2Ref.current;
    const party = curPlayer.draft.map((d) => d.mon);
    if (!hasZacianZamazentaSynergy(party)) return false;
    if (party.some((m) => getCanonicalSpeciesId(m.id) === ETERNATUS_ID)) return false;
    const zacian = party.find((m) => getCanonicalSpeciesId(m.id) === 888);
    const zamazenta = party.find((m) => getCanonicalSpeciesId(m.id) === 889);
    if (!zacian || !zamazenta) return false;

    const eternatus = rollShiny(createEternatus());
    const ownerName = curPlayer.name.trim() || curPlayer.character?.name || `PLAYER ${slot}`;
    setEternatusQueue((prev) =>
      prev.some((q) => q.slot === slot)
        ? prev
        : [
            ...prev,
            {
              slot,
              ownerLabel: `PLAYER ${slot} · ${ownerName}`,
              event: { zacian, zamazenta, eternatus },
            },
          ]
    );
    return true;
  };

  const enqueueKeldeoIfReady = (slot: 1 | 2): boolean => {
    const curPlayer = slot === 1 ? p1Ref.current : p2Ref.current;
    const party = curPlayer.draft.map((d) => d.mon);
    if (!hasSwordsOfJusticeSynergy(party)) return false;
    if (party.some((m) => getCanonicalSpeciesId(m.id) === KELDEO_ID)) return false;
    const cobalion = party.find((m) => getCanonicalSpeciesId(m.id) === 638);
    const terrakion = party.find((m) => getCanonicalSpeciesId(m.id) === 639);
    const virizion = party.find((m) => getCanonicalSpeciesId(m.id) === 640);
    if (!cobalion || !terrakion || !virizion) return false;

    const keldeo = rollShiny(createKeldeo());
    const ownerName = curPlayer.name.trim() || curPlayer.character?.name || `PLAYER ${slot}`;
    setKeldeoQueue((prev) =>
      prev.some((q) => q.slot === slot)
        ? prev
        : [
            ...prev,
            {
              slot,
              ownerLabel: `PLAYER ${slot} · ${ownerName}`,
              event: { cobalion, terrakion, virizion, keldeo },
            },
          ]
    );
    return true;
  };

  const handleCompleteArceusEvent = () => {
    const active = arceusQueue[0];
    if (!active) return;
    if (active.slot === 1) {
      setP1((prev) => ({ ...prev, draft: active.nextDraft, ready: false }));
      setLockedCount1(active.nextDraft.length);
    } else {
      setP2((prev) => ({ ...prev, draft: active.nextDraft, ready: false }));
      setLockedCount2(active.nextDraft.length);
    }
    setArceusQueue((prev) => prev.slice(1));
  };

  const handleCompleteForcesEvent = (replaceSlotIndex: number | null) => {
    const active = forcesQueue[0];
    if (!active) return;
    const applyTransform = (draft: MultiPlayerSetup['draft']): MultiPlayerSetup['draft'] => {
      const transformed = draft.map((entry) => {
        const cid = getCanonicalSpeciesId(entry.mon.id);
        if (cid === 641 || cid === 642 || cid === 645) {
          return { ...entry, mon: transformForceMonToTherian(entry.mon) };
        }
        return entry;
      });
      const enamorus = createEnamorusTherian();
      if (replaceSlotIndex === null || replaceSlotIndex < 0 || replaceSlotIndex >= transformed.length) {
        return [...transformed, { category: 'LEGENDARY', mon: enamorus }];
      }
      const next = [...transformed];
      next[replaceSlotIndex] = { category: 'LEGENDARY', mon: enamorus };
      return next;
    };
    if (active.slot === 1) {
      const nextDraft = applyTransform(p1Ref.current.draft);
      setP1((prev) => ({ ...prev, draft: nextDraft, ready: false }));
      setLockedCount1(nextDraft.length);
    } else {
      const nextDraft = applyTransform(p2Ref.current.draft);
      setP2((prev) => ({ ...prev, draft: nextDraft, ready: false }));
      setLockedCount2(nextDraft.length);
    }
    setForcesQueue((prev) => prev.slice(1));
  };

  const handleCompleteJohtoEvent = (finalTeam: Pokemon[]) => {
    const active = johtoQueue[0];
    if (!active) return;
    const curPlayer = active.slot === 1 ? p1Ref.current : p2Ref.current;
    const catByMon = new Map<Pokemon, DraftCategory>();
    for (const d of curPlayer.draft) catByMon.set(d.mon, d.category);
    const updatedDraft: MultiPlayerSetup['draft'] = finalTeam.map((mon) => ({
      category:
        catByMon.get(mon) ??
        (getCanonicalSpeciesId(mon.id) === 249 || getCanonicalSpeciesId(mon.id) === 250
          ? 'MYTHICAL'
          : 'LEGENDARY'),
      mon,
    }));
    if (active.slot === 1) {
      setP1((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount1(updatedDraft.length);
    } else {
      setP2((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount2(updatedDraft.length);
    }
    setJohtoQueue((prev) => prev.slice(1));
  };

  const handleCompleteOriginGeneEvent = (finalTeam: Pokemon[]) => {
    const active = originGeneQueue[0];
    if (!active) return;
    const curPlayer = active.slot === 1 ? p1Ref.current : p2Ref.current;
    const catByMon = new Map<Pokemon, DraftCategory>();
    for (const d of curPlayer.draft) catByMon.set(d.mon, d.category);
    const updatedDraft: MultiPlayerSetup['draft'] = finalTeam.map((mon) => ({
      category:
        catByMon.get(mon) ??
        (getCanonicalSpeciesId(mon.id) === 150 || getCanonicalSpeciesId(mon.id) === 151
          ? 'MYTHICAL'
          : 'LEGENDARY'),
      mon,
    }));
    if (active.slot === 1) {
      setP1((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount1(updatedDraft.length);
    } else {
      setP2((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount2(updatedDraft.length);
    }
    setOriginGeneQueue((prev) => prev.slice(1));
  };

  const handleCompleteEternatusEvent = (finalTeam: Pokemon[]) => {
    const active = eternatusQueue[0];
    if (!active) return;
    const curPlayer = active.slot === 1 ? p1Ref.current : p2Ref.current;
    const catByMon = new Map<Pokemon, DraftCategory>();
    for (const d of curPlayer.draft) catByMon.set(d.mon, d.category);
    const updatedDraft: MultiPlayerSetup['draft'] = finalTeam.map((mon) => ({
      category:
        catByMon.get(mon) ??
        (getCanonicalSpeciesId(mon.id) === ETERNATUS_ID ? 'MYTHICAL' : 'LEGENDARY'),
      mon,
    }));
    if (active.slot === 1) {
      setP1((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount1(updatedDraft.length);
    } else {
      setP2((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount2(updatedDraft.length);
    }
    setEternatusQueue((prev) => prev.slice(1));
  };

  const handleCompleteKeldeoEvent = (finalTeam: Pokemon[]) => {
    const active = keldeoQueue[0];
    if (!active) return;
    const curPlayer = active.slot === 1 ? p1Ref.current : p2Ref.current;
    const catByMon = new Map<Pokemon, DraftCategory>();
    for (const d of curPlayer.draft) catByMon.set(d.mon, d.category);
    const updatedDraft: MultiPlayerSetup['draft'] = finalTeam.map((mon) => ({
      category:
        catByMon.get(mon) ??
        (getCanonicalSpeciesId(mon.id) === KELDEO_ID ? 'MYTHICAL' : 'LEGENDARY'),
      mon,
    }));
    if (active.slot === 1) {
      setP1((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount1(updatedDraft.length);
    } else {
      setP2((prev) => ({ ...prev, draft: updatedDraft, ready: false }));
      setLockedCount2(updatedDraft.length);
    }
    setKeldeoQueue((prev) => prev.slice(1));
  };

  const startRouletteForSlot = (slot: 1 | 2) => {
    if (slot === 1) {
      const nextDraft = generateMultiDraft(p1Ref.current.rateUpIds ?? []);
      setP1((prev) => ({ ...prev, draft: nextDraft, ready: false }));
      setLockedCount1(0);
      setSpinTick1(0);
      setRouletteActive1(true);
    } else {
      const nextDraft = generateMultiDraft(p2Ref.current.rateUpIds ?? []);
      setP2((prev) => ({ ...prev, draft: nextDraft, ready: false }));
      setLockedCount2(0);
      setSpinTick2(0);
      setRouletteActive2(true);
    }
  };

  // Independent P1 spinning tick & staggered lock-in
  useEffect(() => {
    if (!rouletteActive1) return;

    const spinTimer = window.setInterval(() => {
      setSpinTick1((t) => t + 1);
    }, 65);

    const soundTickTimer = window.setInterval(() => {
      battleSound.click();
    }, 155);

    const lockTimers: number[] = [];
    for (let slot = 1; slot <= 6; slot++) {
      const t = window.setTimeout(() => {
        setLockedCount1(slot);
        if (slot === 6) {
          battleSound.powerUp();
          setRouletteActive1(false);
          if (!enqueueArceusIfReady(1)) {
            if (!enqueueJohtoIfReady(1)) {
              if (!enqueueOriginGeneIfReady(1)) {
                if (!enqueueForcesIfReady(1)) {
                  if (!enqueueEternatusIfReady(1)) {
                    enqueueKeldeoIfReady(1);
                  }
                }
              }
            }
          }
        } else {
          battleSound.uiMenu('CONFIRM');
        }
      }, slot * 520);
      lockTimers.push(t);
    }

    return () => {
      window.clearInterval(spinTimer);
      window.clearInterval(soundTickTimer);
      lockTimers.forEach((id) => window.clearTimeout(id));
    };
  }, [rouletteActive1]);

  // Independent P2 spinning tick & staggered lock-in
  useEffect(() => {
    if (!rouletteActive2) return;

    const spinTimer = window.setInterval(() => {
      setSpinTick2((t) => t + 1);
    }, 65);

    const soundTickTimer = window.setInterval(() => {
      battleSound.click();
    }, 155);

    const lockTimers: number[] = [];
    for (let slot = 1; slot <= 6; slot++) {
      const t = window.setTimeout(() => {
        setLockedCount2(slot);
        if (slot === 6) {
          battleSound.powerUp();
          setRouletteActive2(false);
          if (!enqueueArceusIfReady(2)) {
            if (!enqueueJohtoIfReady(2)) {
              if (!enqueueOriginGeneIfReady(2)) {
                if (!enqueueForcesIfReady(2)) {
                  if (!enqueueEternatusIfReady(2)) {
                    enqueueKeldeoIfReady(2);
                  }
                }
              }
            }
          }
        } else {
          battleSound.uiMenu('CONFIRM');
        }
      }, slot * 520);
      lockTimers.push(t);
    }

    return () => {
      window.clearInterval(spinTimer);
      window.clearInterval(soundTickTimer);
      lockTimers.forEach((id) => window.clearTimeout(id));
    };
  }, [rouletteActive2]);

  const filteredProtagonists = useMemo(() => {
    if (genFilter === 'ALL') return PROTAGONISTS;
    return PROTAGONISTS.filter((c) => c.gen === genFilter);
  }, [genFilter]);

  const filteredRateUpCandidates = useMemo(() => {
    if (rateUpTab === 'ALL') return RATE_UP_CANDIDATES;
    return RATE_UP_CANDIDATES.filter((c) => c.tier === rateUpTab);
  }, [rateUpTab]);

  const candidateById = useMemo(() => {
    const map = new Map<number, Pokemon>();
    for (const c of RATE_UP_CANDIDATES) {
      map.set(c.id, c.sample);
    }
    return map;
  }, []);

  const handleToggleRateUp = (slot: 1 | 2, monId: number) => {
    const curIds = (slot === 1 ? p1.rateUpIds : p2.rateUpIds) ?? [];
    if (curIds.includes(monId)) {
      battleSound.click();
      setRateUpLimitWarn(false);
      const next = curIds.filter((id) => id !== monId);
      if (slot === 1) setP1((prev) => ({ ...prev, rateUpIds: next }));
      else setP2((prev) => ({ ...prev, rateUpIds: next }));
      return;
    }
    if (curIds.length >= 2) {
      battleSound.uiMenu('BACK');
      setRateUpLimitWarn(true);
      return;
    }
    battleSound.uiMenu('CONFIRM');
    setRateUpLimitWarn(false);
    const next = [...curIds, monId];
    if (slot === 1) setP1((prev) => ({ ...prev, rateUpIds: next }));
    else setP2((prev) => ({ ...prev, rateUpIds: next }));
  };

  const handleSelectCharacter = (char: ProtagonistMeta) => {
    battleSound.uiMenu('CONFIRM');
    if (phase === 'CHAR_P1') {
      setP1((prev) => ({ ...prev, character: char }));
      setPhase('CHAR_P2');
    } else if (phase === 'CHAR_P2') {
      setP2((prev) => ({ ...prev, character: char }));
      setPhase('NAME_AND_ROULETTE');
    }
  };

  const handleConfirmName = (slot: 1 | 2) => {
    if (slot === 1) {
      const trimmed = p1.name.trim();
      if (!trimmed) {
        setNameErr1('이름을 입력해 주세요!');
        return;
      }
      setNameErr1('');
      battleSound.uiMenu('CONFIRM');
      setP1((prev) => ({ ...prev, name: trimmed, nameConfirmed: true }));
      if (p1.draft.length === 0 && !rouletteActive1) {
        startRouletteForSlot(1);
      }
    } else {
      const trimmed = p2.name.trim();
      if (!trimmed) {
        setNameErr2('이름을 입력해 주세요!');
        return;
      }
      setNameErr2('');
      battleSound.uiMenu('CONFIRM');
      setP2((prev) => ({ ...prev, name: trimmed, nameConfirmed: true }));
      if (p2.draft.length === 0 && !rouletteActive2) {
        startRouletteForSlot(2);
      }
    }
  };

  const handleToggleReady = (slot: 1 | 2) => {
    if (
      arceusQueue.length > 0 ||
      forcesQueue.length > 0 ||
      johtoQueue.length > 0 ||
      originGeneQueue.length > 0 ||
      eternatusQueue.length > 0 ||
      keldeoQueue.length > 0
    ) {
      return;
    }
    const curSelf = slot === 1 ? p1 : p2;
    const isSpinningSelf = slot === 1 ? rouletteActive1 : rouletteActive2;
    const lockedSelf = slot === 1 ? lockedCount1 : lockedCount2;
    if (isSpinningSelf || curSelf.draft.length === 0 || lockedSelf < curSelf.draft.length) return;

    battleSound.uiMenu(slot === 1 ? 'FIGHT' : 'CONFIRM');
    if (slot === 1) {
      const nextReady = !p1.ready;
      const nextP1 = { ...p1, ready: nextReady };
      setP1(nextP1);
      if (
        nextReady &&
        p2Ref.current.ready &&
        !rouletteActive2 &&
        p2Ref.current.draft.length > 0 &&
        lockedCount2 >= p2Ref.current.draft.length
      ) {
        window.setTimeout(() => onStartBattle(nextP1, p2Ref.current), 260);
      }
    } else {
      const nextReady = !p2.ready;
      const nextP2 = { ...p2, ready: nextReady };
      setP2(nextP2);
      if (
        p1Ref.current.ready &&
        nextReady &&
        !rouletteActive1 &&
        p1Ref.current.draft.length > 0 &&
        lockedCount1 >= p1Ref.current.draft.length
      ) {
        window.setTimeout(() => onStartBattle(p1Ref.current, nextP2), 260);
      }
    }
  };

  const renderCharacterGrid = (activeSlot: 1 | 2) => {
    const isP1 = activeSlot === 1;
    const genTabs: Array<{ val: number | 'ALL'; label: string }> = [
      { val: 'ALL', label: '전체 (1~5세대)' },
      { val: 1, label: '1세대 (관동)' },
      { val: 2, label: '2세대 (성도)' },
      { val: 3, label: '3세대 (호연)' },
      { val: 4, label: '4세대 (신오)' },
      { val: 5, label: '5세대 (하나)' },
    ];

    return (
      <div className="p-4 sm:p-5 space-y-4">
        {/* Step Banner */}
        <div
          className={`rounded-xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
            isP1
              ? 'border-sky-400/60 bg-[linear-gradient(90deg,rgba(14,116,144,0.22),rgba(15,23,42,0.85))]'
              : 'border-rose-400/60 bg-[linear-gradient(90deg,rgba(190,18,60,0.22),rgba(15,23,42,0.85))]'
          }`}
        >
          <div>
            <div
              className={`text-xs font-black tracking-wider ${
                isP1 ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              {isP1 ? 'STEP 1 / 3 · PLAYER 1' : 'STEP 2 / 3 · PLAYER 2'}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
              {isP1
                ? '첫 번째 플레이어의 캐릭터를 선택하세요'
                : '두 번째 플레이어의 캐릭터를 선택하세요'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              포켓몬스터 본가(BW2/PWT) 애니메이션 도트 트레이너 중 원하는 캐릭터를 골라주세요.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isP1 && p1.character && (
              <div className="flex items-center gap-2 bg-slate-900/90 border border-sky-400/50 rounded-lg px-2.5 py-1.5">
                <MultiProtagonistSprite
                  character={p1.character}
                  className="w-8 h-8 shrink-0"
                />
                <div className="text-left">
                  <div className="text-[10px] font-bold text-sky-300">P1 선택 완료</div>
                  <div className="text-xs font-black text-white">
                    {p1.character.genLabel} {p1.character.name}
                  </div>
                </div>
              </div>
            )}
            {!isP1 && (
              <button
                type="button"
                onClick={() => {
                  battleSound.click();
                  setPhase('CHAR_P1');
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                P1 다시 고르기
              </button>
            )}
          </div>
        </div>

        {/* Generation Filter */}
        <div className="flex flex-wrap gap-1.5">
          {genTabs.map((tab) => (
            <button
              key={String(tab.val)}
              type="button"
              onClick={() => {
                battleSound.click();
                setGenFilter(tab.val);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors border ${
                genFilter === tab.val
                  ? isP1
                    ? 'bg-sky-600 border-sky-300 text-white'
                    : 'bg-rose-600 border-rose-300 text-white'
                  : 'bg-[#101522] border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Protagonists Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-[470px] overflow-y-auto pr-1">
          {filteredProtagonists.map((char) => {
            const isHighlightedGen = char.gen === 1 || char.gen === 5;
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => handleSelectCharacter(char)}
                className={`group rounded-xl border-2 p-3 text-left transition-all cursor-pointer flex flex-col justify-between bg-[#111726] hover:bg-[#19233a] ${
                  isP1
                    ? 'border-slate-700 hover:border-sky-400 hover:shadow-[0_0_18px_rgba(56,189,248,0.28)]'
                    : 'border-slate-700 hover:border-rose-400 hover:shadow-[0_0_18px_rgba(244,63,94,0.28)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                        isHighlightedGen
                          ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                          : 'bg-slate-800 text-slate-300 border-slate-600'
                      }`}
                    >
                      {char.genLabel}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        char.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                      }`}
                    >
                      {char.gender === 'M' ? '남성 트레이너' : '여성 트레이너'}
                    </span>
                  </div>

                  <div className="h-[88px] flex items-center justify-center rounded-lg bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08),rgba(9,13,22,0.85))] border border-slate-800/90 mb-2 overflow-hidden">
                    <MultiProtagonistSprite
                      character={char}
                      className="w-[78px] h-[78px] group-hover:scale-110 transition-transform"
                    />
                  </div>

                  <div className="text-sm font-black text-white group-hover:text-yellow-300">
                    {char.name}
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug mt-0.5 line-clamp-2">
                    {char.title}
                  </div>
                </div>

                <div
                  className={`mt-2 pt-1.5 border-t border-slate-800 text-[11px] font-extrabold text-center ${
                    isP1 ? 'text-sky-300' : 'text-rose-300'
                  }`}
                >
                  {isP1 ? 'P1으로 선택' : 'P2로 선택'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPlayerSplitPane = (player: MultiPlayerSetup) => {
    const isP1 = player.slot === 1;
    const char = player.character!;
    const rouletteActive = isP1 ? rouletteActive1 : rouletteActive2;
    const lockedCount = isP1 ? lockedCount1 : lockedCount2;
    const spinTick = isP1 ? spinTick1 : spinTick2;
    const rateUpIds = player.rateUpIds ?? [];

    const showDraftSlots = player.nameConfirmed && player.draft.length > 0;
    const slotCategories = showDraftSlots
      ? player.draft.map((d) => d.category)
      : SLOT_CATEGORIES;
    const allLocked =
      showDraftSlots && !rouletteActive && lockedCount >= player.draft.length;
    const err = isP1 ? nameErr1 : nameErr2;

    return (
      <div
        className={`rounded-2xl border-2 bg-[#111726] p-3.5 sm:p-4 flex flex-col justify-between ${
          isP1 ? 'border-sky-500/70' : 'border-rose-500/70'
        }`}
      >
        <div>
          {/* Player Header & Character Card */}
          <div
            className={`flex items-center gap-3 p-2.5 rounded-xl border mb-2.5 ${
              isP1
                ? 'bg-sky-950/35 border-sky-500/40'
                : 'bg-rose-950/35 border-rose-500/40'
            }`}
          >
            <div className="w-16 h-16 rounded-lg bg-slate-900/90 border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
              <MultiProtagonistSprite character={char} className="w-14 h-14" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black text-white ${
                    isP1 ? 'bg-sky-600' : 'bg-rose-600'
                  }`}
                >
                  PLAYER {player.slot}
                </span>
                <span className="text-[11px] font-bold text-slate-300">
                  {char.genLabel} {char.name}
                </span>
              </div>
              <div className="text-sm font-black text-white truncate mt-1">
                {player.nameConfirmed
                  ? player.name
                  : `${char.name} · 이름을 지어주세요`}
              </div>
              <div className="text-[11px] text-slate-400 truncate">{char.quote}</div>
            </div>
          </div>

          {/* Per-player Independent Rate-Up Bar */}
          <div className="mb-2.5 rounded-xl border border-amber-500/35 bg-[#0e1422] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Star className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-black text-amber-200 flex items-center gap-1.5">
                  <span>P{player.slot} 확률업 ({rateUpIds.length}/2)</span>
                  <span className="text-[9px] font-bold text-slate-400">
                    등장 6배 · 이로치 1/10
                  </span>
                </div>
                {rateUpIds.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {rateUpIds.map((id) => {
                      const mon = candidateById.get(id);
                      if (!mon) return null;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/50 text-[10px] font-extrabold text-amber-100"
                        >
                          <MiniMonSprite mon={mon} size={18} />
                          {mon.nm}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                    준전설 · 초전설 · 환상 중 최대 2마리 선택
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  battleSound.click();
                  setSynergyModalSlot(player.slot);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-400/60 bg-emerald-950/60 hover:bg-emerald-800/65 text-[11px] font-black text-emerald-200 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                시너지
              </button>
              <button
                type="button"
                disabled={rouletteActive}
                onClick={() => {
                  battleSound.click();
                  setRateUpLimitWarn(false);
                  setRateUpTab('ALL');
                  setRateUpModalSlot(player.slot);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black cursor-pointer transition-colors shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                  isP1
                    ? 'bg-sky-950/70 hover:bg-sky-800/70 border-sky-400/60 text-sky-200'
                    : 'bg-rose-950/70 hover:bg-rose-800/70 border-rose-400/60 text-rose-200'
                }`}
              >
                P{player.slot} 확률업 선택
              </button>
            </div>
          </div>

          {/* Name Input Section & Independent Draw/Reroll Controls */}
          <div className="mb-3 rounded-xl border border-slate-700/80 bg-[#0b101b] p-3">
            {!player.nameConfirmed ? (
              <div className="space-y-2">
                <label
                  htmlFor={`multi-name-p${player.slot}`}
                  className="block text-xs font-extrabold text-slate-200"
                >
                  플레이어 {player.slot} 이름
                </label>
                <div className="flex gap-2">
                  <input
                    id={`multi-name-p${player.slot}`}
                    type="text"
                    maxLength={12}
                    value={player.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isP1) {
                        setNameErr1('');
                        setP1((prev) => ({ ...prev, name: val }));
                      } else {
                        setNameErr2('');
                        setP2((prev) => ({ ...prev, name: val }));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleConfirmName(player.slot);
                    }}
                    placeholder={`예: ${char.name}`}
                    className="flex-1 min-w-0 rounded-lg bg-slate-900 border-2 border-slate-700 focus:border-sky-400 outline-none px-3 py-2 text-sm font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleConfirmName(player.slot)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-black text-white cursor-pointer shrink-0 transition-colors ${
                      isP1
                        ? 'bg-sky-600 hover:bg-sky-500'
                        : 'bg-rose-600 hover:bg-rose-500'
                    }`}
                  >
                    확정 &amp; 뽑기
                  </button>
                </div>
                {err && <div className="text-xs font-bold text-rose-400">{err}</div>}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-black text-emerald-200 truncate">
                    이름: {player.name}
                  </span>
                  {!rouletteActive && (
                    <button
                      type="button"
                      onClick={() => {
                        battleSound.click();
                        if (isP1) {
                          setP1((prev) => ({ ...prev, nameConfirmed: false, ready: false }));
                        } else {
                          setP2((prev) => ({ ...prev, nameConfirmed: false, ready: false }));
                        }
                      }}
                      className="text-[11px] font-bold text-slate-400 hover:text-white underline cursor-pointer shrink-0"
                    >
                      이름 수정
                    </button>
                  )}
                </div>

                {!rouletteActive && (
                  <button
                    type="button"
                    onClick={() => {
                      battleSound.click();
                      startRouletteForSlot(player.slot);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-black text-white cursor-pointer transition-colors shrink-0 ${
                      player.draft.length === 0
                        ? isP1
                          ? 'bg-sky-600 hover:bg-sky-500 border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                          : 'bg-rose-600 hover:bg-rose-500 border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
                        : 'bg-amber-600/90 hover:bg-amber-500 border-amber-300/60'
                    }`}
                  >
                    <Dices className="w-3.5 h-3.5" />
                    {player.draft.length === 0
                      ? `P${player.slot} 포켓몬 뽑기`
                      : `P${player.slot} 다시 뽑기`}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Vertical Party Roulette List */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-400 px-1 mb-1">
              <span>
                {player.draft.length === 4 && player.draft.some((d) => d.mon.id === 493)
                  ? '✨ 창세의 공명 파티 (오리진 삼신 · 아르세우스)'
                  : '세로 파티 슬롯 (일반3 · 전설&환상3)'}
              </span>
              {showDraftSlots && (
                <span className="text-amber-300 flex items-center gap-1">
                  {rouletteActive ? (
                    <>
                      <Dices className="w-3.5 h-3.5 animate-spin" />
                      룰렛 추첨 중 ({lockedCount}/{player.draft.length})
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {player.draft.length}마리 배정 완료!
                    </>
                  )}
                </span>
              )}
            </div>

            {slotCategories.map((category, idx) => {
              const catMeta = CATEGORY_META[category];
              const isLocked = showDraftSlots && idx < lockedCount;
              const isSpinning = showDraftSlots && rouletteActive && !isLocked;

              let displayMon: Pokemon | null = null;
              if (isLocked) {
                displayMon = player.draft[idx]?.mon ?? null;
              } else if (isSpinning) {
                const pool = roulettePoolMap[category];
                const offset = idx * 7 + (isP1 ? 0 : 13);
                displayMon = pool[(spinTick + offset) % pool.length];
              }

              return (
                <div
                  key={idx}
                  className={`rounded-xl border-2 px-2.5 py-2 transition-all flex items-center gap-2.5 min-h-[66px] ${
                    isLocked
                      ? `${catMeta.borderCls} bg-[#161f33] shadow-[0_0_12px_rgba(56,189,248,0.12)]`
                      : isSpinning
                        ? 'border-amber-400/75 bg-[#1b243b] animate-pulse'
                        : 'border-slate-800 bg-[#0b101b]/75 opacity-75'
                  }`}
                >
                  {/* Slot Index */}
                  <div className="w-6 h-6 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-[11px] font-num font-black text-slate-300 shrink-0">
                    {idx + 1}
                  </div>

                  {/* Mon Sprite */}
                  {displayMon ? (
                    <div
                      className={`w-12 h-12 rounded-lg border flex items-center justify-center overflow-hidden shrink-0 ${
                        isLocked && displayMon.shiny
                          ? 'bg-amber-950/60 border-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.4)]'
                          : 'bg-slate-900/90 border-slate-700/80'
                      } ${isSpinning ? 'scale-95 blur-[0.4px]' : ''}`}
                    >
                      <MiniMonSprite mon={displayMon} size={46} />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-lg text-slate-600 shrink-0">
                      ?
                    </div>
                  )}

                  {/* Mon Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-[1px] rounded text-[9px] font-black border shrink-0 ${catMeta.badgeCls}`}
                      >
                        {catMeta.label}
                      </span>
                      {displayMon ? (
                        <span className="text-sm font-black text-white truncate">
                          {isLocked && displayMon.shiny ? '✨ ' : ''}
                          {displayMon.nm}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-slate-500">
                          {player.nameConfirmed
                            ? `P${player.slot} 포켓몬 뽑기 버튼을 눌러 추첨`
                            : '이름 확정 시 개별 룰렛 추첨'}
                        </span>
                      )}
                      {isLocked && (
                        <span className="ml-auto text-[10px] font-black text-emerald-300 shrink-0">
                          🔒 확정
                        </span>
                      )}
                    </div>

                    {displayMon && (
                      <div className="flex items-center flex-wrap gap-1 mt-1">
                        {displayMon.tp.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-[1px] rounded text-[9px] font-extrabold text-white"
                            style={{ backgroundColor: TC[t] }}
                          >
                            {t}
                          </span>
                        ))}
                        {isLocked && (
                          <span className="text-[10px] font-num text-slate-300 ml-1">
                            HP {displayMon.maxHp} · 공 {displayMon.st.atk} · 방{' '}
                            {displayMon.st.def} · 특공 {displayMon.st.spa} · 특방{' '}
                            {displayMon.st.spd} · 스핏 {displayMon.st.spe}
                          </span>
                        )}
                      </div>
                    )}

                    {isLocked && displayMon && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {displayMon.mv.map((mv) => (
                          <span
                            key={mv.name}
                            className="px-1.5 py-[1px] rounded bg-slate-900/90 border border-slate-700/80 text-[9px] font-bold text-slate-200"
                          >
                            {mv.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ready Button */}
        <div className="mt-4 pt-3 border-t border-slate-800">
          <button
            type="button"
            disabled={!allLocked || arceusQueue.length > 0}
            onClick={() => handleToggleReady(player.slot)}
            className={`w-full py-3 rounded-xl border-2 text-sm font-black cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed ${
              player.ready
                ? 'border-emerald-300 bg-emerald-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.5)]'
                : isP1
                  ? 'border-sky-400 bg-sky-600 hover:bg-sky-500 text-white'
                  : 'border-rose-400 bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            {player.ready ? (
              <>
                <Check className="w-4 h-4" />
                준비 완료! (상대 준비 대기 중)
              </>
            ) : allLocked ? (
              <>
                <Swords className="w-4 h-4" />
                {player.name} 준비 버튼 누르기
              </>
            ) : rouletteActive ? (
              '룰렛 진행 중...'
            ) : (
              `P${player.slot} 포켓몬 배정 대기`
            )}
          </button>
        </div>
      </div>
    );
  };

  const modalPlayer = rateUpModalSlot === 1 ? p1 : rateUpModalSlot === 2 ? p2 : null;
  const modalSelectedIds = modalPlayer?.rateUpIds ?? [];

  return (
    <div className="w-full">
      {/* Top Sub-bar inside Multi Setup */}
      <div className="px-4 py-2.5 bg-[#0d121f] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-gradient-to-r from-sky-600 to-rose-600 text-white text-[11px] font-black">
            2P MULTI BATTLE
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-slate-200">
            멀티 실전배틀 설정
          </span>
        </div>
        <div className="flex items-center gap-2">
          {hasAnyMultiSavedSlot(multiSaveSlots) && onLoadMultiSlot && (
            <button
              type="button"
              onClick={() => {
                battleSound.click();
                setLoadModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600/25 hover:bg-sky-500/40 border border-sky-400/60 text-xs font-black text-sky-200 cursor-pointer"
            >
              💾 멀티 이어하기
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              battleSound.click();
              setSynergyModalSlot(1);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-xs font-black text-emerald-200 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            시너지 도감
          </button>
          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onExitToSingle();
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
          >
            싱글 모드로 돌아가기
          </button>
        </div>
      </div>

      {phase === 'CHAR_P1' && renderCharacterGrid(1)}
      {phase === 'CHAR_P2' && renderCharacterGrid(2)}
      {phase === 'NAME_AND_ROULETTE' && p1.character && p2.character && (
        <div className="p-4 sm:p-5 space-y-3">
          <div className="px-1">
            <div className="text-xs font-black text-amber-300">
              STEP 3 / 3 · 개별 이름 입력 · 확률업 · 독립 포켓몬 룰렛
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              각 플레이어가 따로 확률업 포켓몬(최대 2마리)을 고르고, 이름을 확정해 일반 3 · 전설&amp;환상 3마리를 뽑을 수 있습니다. (6번 슬롯은 초전설 또는 환상 확정)
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderPlayerSplitPane(p1)}
            {renderPlayerSplitPane(p2)}
          </div>
        </div>
      )}

      {/* Per-player Rate-Up Selection Modal */}
      {rateUpModalSlot !== null && modalPlayer && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`PLAYER ${rateUpModalSlot} 확률업 포켓몬 선택`}
        >
          <div
            className={`w-full max-w-[780px] max-h-[88vh] flex flex-col rounded-2xl border-2 bg-[#0f1628] shadow-2xl overflow-hidden ${
              rateUpModalSlot === 1 ? 'border-sky-400/75' : 'border-rose-400/75'
            }`}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-800 bg-[#0b101d] flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black text-white ${
                      rateUpModalSlot === 1 ? 'bg-sky-600' : 'bg-rose-600'
                    }`}
                  >
                    PLAYER {rateUpModalSlot}
                  </span>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    확률업 포켓몬 선택 ({modalSelectedIds.length}/2)
                  </h3>
                </div>
                <p className="text-[11px] text-amber-200/90 mt-0.5">
                  선택한 포켓몬은 뽑기 등장 확률이 6배(기존 대비 약 2.5~3배 상향)로 오르고, 이로치 등장 확률이 1/10 (10%)로 적용됩니다!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  battleSound.click();
                  setRateUpModalSlot(null);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Selected Bar + Tier Tabs */}
            <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#11192d] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[0, 1].map((slotIdx) => {
                    const pickedId = modalSelectedIds[slotIdx];
                    const mon = pickedId !== undefined ? candidateById.get(pickedId) : null;
                    return mon ? (
                      <button
                        key={pickedId}
                        type="button"
                        onClick={() => handleToggleRateUp(rateUpModalSlot, pickedId)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-300/70 text-xs font-black text-amber-100 cursor-pointer hover:bg-rose-500/25 hover:border-rose-300"
                        title="클릭하여 해제"
                      >
                        <MiniMonSprite mon={mon} size={22} />
                        <span>{mon.nm}</span>
                        <X className="w-3 h-3 text-amber-200" />
                      </button>
                    ) : (
                      <span
                        key={`empty-${slotIdx}`}
                        className="px-2.5 py-1 rounded-lg border border-dashed border-slate-700 bg-slate-900/60 text-[11px] font-bold text-slate-500"
                      >
                        슬롯 {slotIdx + 1} 비어있음
                      </span>
                    );
                  })}
                </div>
                {modalSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      battleSound.click();
                      setRateUpLimitWarn(false);
                      if (rateUpModalSlot === 1) setP1((prev) => ({ ...prev, rateUpIds: [] }));
                      else setP2((prev) => ({ ...prev, rateUpIds: [] }));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    선택 초기화
                  </button>
                )}
              </div>

              {rateUpLimitWarn && (
                <div className="text-[11px] font-black text-rose-300">
                  ⚠️ 확률업 포켓몬은 최대 2마리까지만 선택할 수 있습니다. 기존 슬롯을 해제한 뒤 선택해 주세요.
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'ALL', label: '전체' },
                    { id: 'SUB_LEGENDARY', label: '준전설' },
                    { id: 'HIGH_LEGENDARY', label: '초전설' },
                    { id: 'MYTHICAL', label: '환상' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      battleSound.click();
                      setRateUpTab(t.id);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold border cursor-pointer transition-colors ${
                      rateUpTab === t.id
                        ? rateUpModalSlot === 1
                          ? 'bg-sky-600 border-sky-300 text-white'
                          : 'bg-rose-600 border-rose-300 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Candidate Grid */}
            <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
              {filteredRateUpCandidates.map(({ id, tier, sample }) => {
                const selected = modalSelectedIds.includes(id);
                const tMeta = TIER_META[tier];
                return (
                  <button
                    key={`${tier}-${id}`}
                    type="button"
                    onClick={() => handleToggleRateUp(rateUpModalSlot, id)}
                    className={`rounded-xl border-2 p-2.5 text-left cursor-pointer transition-all flex flex-col items-center gap-1 ${
                      selected
                        ? 'border-amber-300 bg-amber-500/20 shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                        : 'border-slate-700/80 bg-[#121a2f] hover:border-slate-500 hover:bg-[#18223d]'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <span
                        className={`px-1.5 py-[1px] rounded text-[9px] font-black border ${tMeta.badgeCls}`}
                      >
                        {tMeta.label}
                      </span>
                      {selected && (
                        <span className="px-1.5 py-[1px] rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                          선택됨
                        </span>
                      )}
                    </div>
                    <div className="h-14 flex items-center justify-center">
                      <MiniMonSprite mon={sample} size={52} />
                    </div>
                    <div className="text-xs font-black text-white text-center truncate w-full">
                      {sample.nm}
                    </div>
                    <div className="flex items-center justify-center gap-1 flex-wrap">
                      {sample.tp.map((tp) => (
                        <span
                          key={tp}
                          className="px-1.5 py-[1px] rounded text-[9px] font-extrabold text-white"
                          style={{ backgroundColor: TC[tp] }}
                        >
                          {tp}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t border-slate-800 bg-[#0b101d] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  battleSound.uiMenu('CONFIRM');
                  setRateUpModalSlot(null);
                }}
                className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-black text-white cursor-pointer ${
                  rateUpModalSlot === 1
                    ? 'bg-sky-600 hover:bg-sky-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                선택 완료 ({modalSelectedIds.length}/2)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multiplayer Arceus Creation Event Modal */}
      {arceusQueue[0] && (
        <ArceusCreationOverlay
          event={arceusQueue[0].event}
          ownerLabel={arceusQueue[0].ownerLabel}
          onComplete={handleCompleteArceusEvent}
        />
      )}

      {/* Multiplayer Forces of Nature Awakening Modal */}
      {!arceusQueue[0] && forcesQueue[0] && (
        <ForcesOfNatureOverlay
          party={(forcesQueue[0].slot === 1 ? p1.draft : p2.draft).map((d) => d.mon)}
          ownerLabel={forcesQueue[0].ownerLabel}
          onConfirm={handleCompleteForcesEvent}
        />
      )}

      {/* Multiplayer Johto Beast Trio Guardian Awakening Modal */}
      {!arceusQueue[0] && !forcesQueue[0] && johtoQueue[0] && (
        <JohtoTowerEventOverlay
          event={johtoQueue[0].event}
          currentParty={(johtoQueue[0].slot === 1 ? p1.draft : p2.draft).map((d) => d.mon)}
          ownerLabel={johtoQueue[0].ownerLabel}
          onComplete={handleCompleteJohtoEvent}
        />
      )}

      {/* Multiplayer Origin Gene (Legendary Birds -> Psyshock -> Mew & Mewtwo) Modal */}
      {!arceusQueue[0] && !forcesQueue[0] && !johtoQueue[0] && originGeneQueue[0] && (
        <OriginGeneEventOverlay
          event={originGeneQueue[0].event}
          currentParty={(originGeneQueue[0].slot === 1 ? p1.draft : p2.draft).map((d) => d.mon)}
          ownerLabel={originGeneQueue[0].ownerLabel}
          onComplete={handleCompleteOriginGeneEvent}
        />
      )}

      {/* Multiplayer Galar Darkest Day Calamity Pillar -> Eternatus Modal */}
      {!arceusQueue[0] &&
        !forcesQueue[0] &&
        !johtoQueue[0] &&
        !originGeneQueue[0] &&
        eternatusQueue[0] && (
          <EternatusEventOverlay
            event={eternatusQueue[0].event}
            currentParty={(eternatusQueue[0].slot === 1 ? p1.draft : p2.draft).map((d) => d.mon)}
            ownerLabel={eternatusQueue[0].ownerLabel}
            onComplete={handleCompleteEternatusEvent}
          />
        )}

      {/* Multiplayer Swords of Justice -> Keldeo Modal */}
      {!arceusQueue[0] &&
        !forcesQueue[0] &&
        !johtoQueue[0] &&
        !originGeneQueue[0] &&
        !eternatusQueue[0] &&
        keldeoQueue[0] && (
          <KeldeoEventOverlay
            event={keldeoQueue[0].event}
            currentParty={(keldeoQueue[0].slot === 1 ? p1.draft : p2.draft).map((d) => d.mon)}
            ownerLabel={keldeoQueue[0].ownerLabel}
            onComplete={handleCompleteKeldeoEvent}
          />
        )}

      {/* Multiplayer Synergy Viewer Modal */}
      {synergyModalSlot !== null && (
        <SynergyModal
          team={(synergyModalSlot === 1 ? p1.draft : p2.draft).map((d) => d.mon)}
          teams={[
            {
              id: 'p1',
              label: `P1 ${p1.name.trim() || p1.character?.name || 'PLAYER 1'} 파티`,
              team: p1.draft.map((d) => d.mon),
            },
            {
              id: 'p2',
              label: `P2 ${p2.name.trim() || p2.character?.name || 'PLAYER 2'} 파티`,
              team: p2.draft.map((d) => d.mon),
            },
          ]}
          initialTeamId={synergyModalSlot === 1 ? 'p1' : 'p2'}
          onClose={() => {
            battleSound.click();
            setSynergyModalSlot(null);
          }}
        />
      )}

      {loadModalOpen && onLoadMultiSlot && (
        <SaveResumeModal
          mode="load"
          variant="MULTI"
          multiSaveSlots={multiSaveSlots}
          onLoadSlot={(slot) => {
            battleSound.click();
            setLoadModalOpen(false);
            onLoadMultiSlot(slot);
          }}
          onDeleteSlot={(slot) => {
            battleSound.click();
            onDeleteMultiSlot?.(slot);
          }}
          onCancel={() => {
            battleSound.click();
            setLoadModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

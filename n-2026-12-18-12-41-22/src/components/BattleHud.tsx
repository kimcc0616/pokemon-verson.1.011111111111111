import React from 'react';
import { ABILITY_DEFS, getPokemonAbilityDef, SPECIES_ABILITY_MAP } from '../data/abilities';
import {
  TC,
  hasAllLegendaryBirds,
  hasAllRuinousQuartet,
  hasAllTherianForcesSynergy,
  hasDarkraiCresseliaSynergy,
  hasFullRegiParty,
  hasWeatherTrioSynergy,
  isDarkraiCresseliaMon,
  isForcesOfNatureMon,
  isLegendaryBird,
  isRegiSynergyMon,
  isRuinousMon,
  isWeatherTrioMon,
} from '../data/pokemonData';
import type { EnemyScreens, Pokemon, StatKey, StatusCondition } from '../types/battle';

interface BattleHudProps {
  mon: Pokemon;
  team: Pokemon[];
  isPlayer: boolean;
  hidden?: boolean;
  screens?: EnemyScreens;
  stealthRock?: boolean;
}

const STATUS_MAP: Record<Exclude<StatusCondition, 0>, { label: string; bg: string }> = {
  PAR: { label: '마비', bg: 'bg-yellow-500' },
  BRN: { label: '화상', bg: 'bg-red-500' },
  FRZ: { label: '얼음', bg: 'bg-sky-400' },
  SLP: { label: '잠듦', bg: 'bg-slate-500' },
  PSN: { label: '독', bg: 'bg-purple-600' },
  TOX: { label: '맹독', bg: 'bg-purple-700' },
};

const STAT_LABELS: Record<StatKey, string> = {
  atk: '공',
  def: '방',
  spa: '특공',
  spd: '특방',
  spe: '스핏',
};

export const BattleHud: React.FC<BattleHudProps> = ({
  mon,
  team,
  isPlayer,
  hidden = false,
  screens,
  stealthRock = false,
}) => {
  const pct = Math.max(0, (mon.hp / mon.maxHp) * 100);
  const barColor = pct > 50 ? 'var(--hp-g)' : pct > 20 ? 'var(--hp-y)' : 'var(--hp-r)';
  const hideClass = hidden ? (isPlayer ? 'hide-r' : 'hide-l') : '';
  const disguised = !isPlayer ? mon.illusionTarget : undefined;
  const shownName = disguised ? disguised.nm : mon.nm;
  const shownShiny = disguised ? disguised.shiny : mon.shiny;
  const ruinousComplete = !disguised && isRuinousMon(mon) && hasAllRuinousQuartet(team);
  const regiComplete = !disguised && isRegiSynergyMon(mon) && hasFullRegiParty(team);
  const birdsComplete = !disguised && isLegendaryBird(mon) && hasAllLegendaryBirds(team);
  const forcesComplete =
    !disguised && isForcesOfNatureMon(mon) && hasAllTherianForcesSynergy(team);
  const weatherTrioComplete =
    !disguised && isWeatherTrioMon(mon) && hasWeatherTrioSynergy(team);
  const darkraiCresseliaComplete =
    !disguised && isDarkraiCresseliaMon(mon) && hasDarkraiCresseliaSynergy(team);
  const ab = disguised
    ? ABILITY_DEFS[SPECIES_ABILITY_MAP[disguised.id] ?? 'clear_body']
    : getPokemonAbilityDef(mon);

  return (
    <div
      className={`hud-box absolute z-[5] w-[152px] sm:w-[308px] rounded-[10px_4px] sm:rounded-[14px_4px] border-2 sm:border-[3px] border-[#2b3248] bg-[#f8fbff]/95 px-2 py-1.5 sm:px-3.5 sm:py-2.5 text-[#1d2333] shadow-[0_3px_0_rgba(20,25,40,0.35)] sm:shadow-[0_6px_0_rgba(20,25,40,0.35)] ${
        isPlayer ? 'right-2 bottom-2 sm:right-6 sm:bottom-4' : 'left-2 top-2 sm:left-6 sm:top-4'
      } ${hideClass}`}
    >
      <div className="flex items-center justify-between font-extrabold text-[11px] sm:text-[15px] mb-0.5 sm:mb-1 leading-tight">
        <span className="truncate pr-1 sm:pr-2">
          {shownShiny ? '✨ ' : ''}
          {shownName}
        </span>
        <div className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-xs shrink-0">
          {mon.sts !== 0 && (
            <span
              className={`px-1 sm:px-1.5 py-0 sm:py-0.5 rounded text-white font-bold text-[8px] sm:text-[11px] ${STATUS_MAP[mon.sts].bg}`}
            >
              {STATUS_MAP[mon.sts].label}
            </span>
          )}
          <span className="font-num text-slate-700">Lv.50</span>
        </div>
      </div>

      <div className="flex items-center flex-wrap gap-0.5 sm:gap-1 mb-1 sm:mb-1.5">
        {mon.tp.map((t) => (
          <span
            key={t}
            className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-extrabold text-white leading-tight"
            style={{ backgroundColor: TC[t] }}
          >
            {t}
          </span>
        ))}
        {ruinousComplete && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-black text-zinc-100 bg-zinc-950 border border-zinc-500/80 shadow-[0_0_8px_rgba(0,0,0,0.65)] leading-tight">
            재앙의파편
          </span>
        )}
        {regiComplete && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-black text-amber-100 bg-amber-950 border border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.45)] leading-tight">
            고대의 기운
          </span>
        )}
        {birdsComplete && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-black text-pink-100 bg-fuchsia-950 border border-pink-400/80 shadow-[0_0_8px_rgba(244,114,182,0.45)] leading-tight">
            모든 포켓몬의 유전자
          </span>
        )}
        {forcesComplete && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-black text-emerald-100 bg-emerald-950 border border-emerald-400/80 shadow-[0_0_8px_rgba(16,185,129,0.45)] leading-tight">
            화신의 계약
          </span>
        )}
        {weatherTrioComplete && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-black text-white bg-[linear-gradient(90deg,#ef4444,#f59e0b,#10b981,#0ea5e9,#8b5cf6,#ec4899)] border border-white/80 shadow-[0_0_10px_rgba(250,204,21,0.65)] [text-shadow:0_1px_2px_rgba(0,0,0,0.85)] leading-tight">
            세계의 균형
          </span>
        )}
        {darkraiCresseliaComplete && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-black text-indigo-100 bg-[linear-gradient(90deg,#1e1b4b,#4c1d95,#312e81)] border border-amber-300/80 shadow-[0_0_9px_rgba(129,140,248,0.6)] leading-tight">
            신월과 만월
          </span>
        )}
        <span
          className="text-[8px] sm:text-[10px] font-extrabold text-slate-700 ml-0.5 truncate leading-tight"
          title={ab.desc}
        >
          · 특성 {ab.name}
        </span>
        {mon.shadow && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-extrabold text-purple-100 bg-purple-900 border border-purple-400/60 leading-tight">
            🌑 그림자
          </span>
        )}
        {mon.tera !== 0 && mon.tt !== 0 && (
          <span
            className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-extrabold text-white leading-tight"
            style={{ backgroundColor: TC[mon.tt] }}
          >
            💎 테라:{mon.tt}
          </span>
        )}
        {mon.plateType && (
          <span
            className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-extrabold text-white leading-tight"
            style={{ backgroundColor: TC[mon.plateType] }}
          >
            ✨ 플레이트:{mon.plateType}
          </span>
        )}
        {mon.berserkRootShieldHits !== undefined && mon.berserkRootShieldHits > 0 && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-extrabold text-rose-100 bg-rose-950 border border-rose-500/70 leading-tight">
            🌳 거목의 뿌리 결계({mon.berserkRootShieldHits})
          </span>
        )}
        {mon.ashWaterVeilHits !== undefined && mon.ashWaterVeilHits > 0 && (
          <span className="px-1 sm:px-1.5 py-0 sm:py-[1px] rounded text-[8px] sm:text-[10px] font-extrabold text-cyan-100 bg-sky-950 border border-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.5)] leading-tight">
            💧 물보라 결계({mon.ashWaterVeilHits})
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 sm:gap-2 bg-[#2b3248] px-1 sm:px-1.5 py-[2px] sm:py-[3px] rounded-full">
        <span className="text-[#ffd166] font-black text-[9px] sm:text-[11px] tracking-tight">HP</span>
        <div className="flex-1 h-[6px] sm:h-[10px] bg-[#141824] rounded-full overflow-hidden">
          <div
            className="h-full transition-[width,background-color]"
            style={{
              width: `${pct}%`,
              backgroundColor: barColor,
              transitionDuration: 'calc(400ms / var(--battle-speed, 1))',
            }}
          />
        </div>
      </div>

      {isPlayer && (
        <div className="font-num text-right text-[10px] sm:text-xs font-extrabold mt-0.5 sm:mt-1 text-slate-700 leading-tight">
          {mon.hp} / {mon.maxHp}
        </div>
      )}

      <div className="flex items-center gap-1 sm:gap-1.5 mt-1 sm:mt-1.5">
        {team.map((m, idx) => (
          <div
            key={`${m.id}-${idx}`}
            title={`${m.nm} (${m.hp > 0 ? `${m.hp}/${m.maxHp}` : '기절'})`}
            className={`w-[9px] h-[9px] sm:w-[13px] sm:h-[13px] rounded-full border sm:border-[1.5px] border-slate-800 ${
              m.hp <= 0
                ? 'bg-slate-500 opacity-45'
                : 'bg-[linear-gradient(180deg,#ef4444_50%,#fff_50%)]'
            }`}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-0.5 sm:gap-1 mt-0.5 sm:mt-1 min-h-[12px] sm:min-h-[16px]">
        {(Object.entries(mon.stg) as Array<[StatKey, number]>)
          .filter(([, v]) => v !== 0)
          .map(([k, v]) => (
            <span
              key={k}
              className={`text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded leading-tight ${
                v > 0 ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
              }`}
            >
              {STAT_LABELS[k]}
              {v > 0 ? `+${v}` : v}
            </span>
          ))}
        {screens && screens.ls > 0 && (
          <span className="text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded bg-sky-100 text-sky-800 leading-tight">
            장막({screens.ls})
          </span>
        )}
        {screens && screens.rf > 0 && (
          <span className="text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded bg-amber-100 text-amber-800 leading-tight">
            리플({screens.rf})
          </span>
        )}
        {stealthRock && (
          <span className="text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded bg-stone-200 text-stone-800 leading-tight">
            스텔스록
          </span>
        )}
        {mon.taunt !== undefined && mon.taunt > 0 && (
          <span className="text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded bg-rose-100 text-rose-700 leading-tight">
            도발({mon.taunt})
          </span>
        )}
        {mon.cursed ? (
          <span className="text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded bg-purple-100 text-purple-800 leading-tight">
            저주
          </span>
        ) : null}
        {mon.seed ? (
          <span className="text-[8px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0 sm:py-[1px] rounded bg-emerald-100 text-emerald-800 leading-tight">
            씨뿌리기
          </span>
        ) : null}
      </div>
    </div>
  );
};

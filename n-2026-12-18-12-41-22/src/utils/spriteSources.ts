export interface BattleSpriteSource {
  url: string;
  flip: boolean;
  isAnimated: boolean;
  isPixelDot: boolean;
}

/**
 * Builds ordered fallback sources for Pokémon battle sprites (100% 2D pixel-dot):
 * 1. Official Gen-5 animated dot sprites (Showdown gen5ani / PokeAPI black-white/animated)
 * 2. Front-view animated dot fallbacks (flipped for player back slot if no back-view GIF exists)
 * 3. Static 2D pixel-dot PNG fallbacks (Showdown gen5 / PokeAPI sprites/pokemon)
 */
export function buildBattleSpriteSources(
  id: number,
  sd: string,
  shiny: boolean | undefined,
  isBack: boolean
): BattleSpriteSource[] {
  if (id === 716 || sd === 'xerneas' || sd === 'xerneas-active') {
    const activeNormal: BattleSpriteSource[] = [
      {
        url: 'https://play.pokemonshowdown.com/sprites/gen5ani/xerneas.gif',
        flip: isBack,
        isAnimated: true,
        isPixelDot: true,
      },
      {
        url: 'https://play.pokemonshowdown.com/sprites/bwani/xerneas.gif',
        flip: isBack,
        isAnimated: true,
        isPixelDot: true,
      },
      {
        url: isBack
          ? 'https://play.pokemonshowdown.com/sprites/gen5-back/xerneas.png'
          : 'https://play.pokemonshowdown.com/sprites/gen5/xerneas.png',
        flip: false,
        isAnimated: false,
        isPixelDot: true,
      },
      ...(isBack
        ? [
            {
              url: 'https://play.pokemonshowdown.com/sprites/gen5/xerneas.png',
              flip: true,
              isAnimated: false,
              isPixelDot: true,
            },
          ]
        : []),
      {
        url: isBack
          ? 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/716-active.png'
          : 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/716-active.png',
        flip: false,
        isAnimated: false,
        isPixelDot: true,
      },
      ...(isBack
        ? [
            {
              url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/716-active.png',
              flip: true,
              isAnimated: false,
              isPixelDot: true,
            },
          ]
        : []),
      {
        url: isBack
          ? 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/716.png'
          : 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/716.png',
        flip: false,
        isAnimated: false,
        isPixelDot: true,
      },
    ];

    if (!shiny) {
      return activeNormal;
    }

    const activeShiny: BattleSpriteSource[] = [
      {
        url: 'https://play.pokemonshowdown.com/sprites/gen5ani-shiny/xerneas.gif',
        flip: isBack,
        isAnimated: true,
        isPixelDot: true,
      },
      {
        url: isBack
          ? 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/shiny/716-active.png'
          : 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/716-active.png',
        flip: false,
        isAnimated: false,
        isPixelDot: true,
      },
      ...(isBack
        ? [
            {
              url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/716-active.png',
              flip: true,
              isAnimated: false,
              isPixelDot: true,
            },
          ]
        : []),
    ];

    return [...activeShiny, ...activeNormal];
  }

  const normalAnimated: BattleSpriteSource[] = [
    {
      url: isBack
        ? `https://play.pokemonshowdown.com/sprites/gen5ani-back/${sd}.gif`
        : `https://play.pokemonshowdown.com/sprites/gen5ani/${sd}.gif`,
      flip: false,
      isAnimated: true,
      isPixelDot: true,
    },
    {
      url: isBack
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/back/${id}.gif`
        : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`,
      flip: false,
      isAnimated: true,
      isPixelDot: true,
    },
    ...(isBack
      ? [
          {
            url: `https://play.pokemonshowdown.com/sprites/gen5ani/${sd}.gif`,
            flip: true,
            isAnimated: true,
            isPixelDot: true,
          },
          {
            url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`,
            flip: true,
            isAnimated: true,
            isPixelDot: true,
          },
        ]
      : []),
  ];

  const normalStatic: BattleSpriteSource[] = [
    {
      url: isBack
        ? `https://play.pokemonshowdown.com/sprites/gen5-back/${sd}.png`
        : `https://play.pokemonshowdown.com/sprites/gen5/${sd}.png`,
      flip: false,
      isAnimated: false,
      isPixelDot: true,
    },
    ...(isBack
      ? [
          {
            url: `https://play.pokemonshowdown.com/sprites/gen5/${sd}.png`,
            flip: true,
            isAnimated: false,
            isPixelDot: true,
          },
        ]
      : []),
    {
      url: isBack
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${id}.png`
        : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
      flip: false,
      isAnimated: false,
      isPixelDot: true,
    },
    ...(isBack
      ? [
          {
            url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
            flip: true,
            isAnimated: false,
            isPixelDot: true,
          },
        ]
      : []),
  ];

  if (!shiny) {
    return [...normalAnimated, ...normalStatic];
  }

  const shinyAnimated: BattleSpriteSource[] = [
    {
      url: isBack
        ? `https://play.pokemonshowdown.com/sprites/gen5ani-back-shiny/${sd}.gif`
        : `https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${sd}.gif`,
      flip: false,
      isAnimated: true,
      isPixelDot: true,
    },
    {
      url: isBack
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/back/shiny/${id}.gif`
        : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/shiny/${id}.gif`,
      flip: false,
      isAnimated: true,
      isPixelDot: true,
    },
    ...(isBack
      ? [
          {
            url: `https://play.pokemonshowdown.com/sprites/gen5ani-shiny/${sd}.gif`,
            flip: true,
            isAnimated: true,
            isPixelDot: true,
          },
          {
            url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/shiny/${id}.gif`,
            flip: true,
            isAnimated: true,
            isPixelDot: true,
          },
        ]
      : []),
  ];

  const shinyStatic: BattleSpriteSource[] = [
    {
      url: isBack
        ? `https://play.pokemonshowdown.com/sprites/gen5-back-shiny/${sd}.png`
        : `https://play.pokemonshowdown.com/sprites/gen5-shiny/${sd}.png`,
      flip: false,
      isAnimated: false,
      isPixelDot: true,
    },
    ...(isBack
      ? [
          {
            url: `https://play.pokemonshowdown.com/sprites/gen5-shiny/${sd}.png`,
            flip: true,
            isAnimated: false,
            isPixelDot: true,
          },
        ]
      : []),
    {
      url: isBack
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/shiny/${id}.png`
        : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`,
      flip: false,
      isAnimated: false,
      isPixelDot: true,
    },
    ...(isBack
      ? [
          {
            url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`,
            flip: true,
            isAnimated: false,
            isPixelDot: true,
          },
        ]
      : []),
  ];

  return [...shinyAnimated, ...normalAnimated, ...shinyStatic, ...normalStatic];
}

export function buildFrontAnimatedUrls(
  id: number,
  sd: string,
  shiny?: boolean
): string[] {
  return buildBattleSpriteSources(id, sd, shiny, false).map((s) => s.url);
}

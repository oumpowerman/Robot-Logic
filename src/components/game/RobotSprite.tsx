import React from 'react';
import type { Direction, RobotCosmetics } from '../../types/game.ts';
import { CHASSIS_PALETTE } from '../../game/shopCatalog.ts';

interface RobotSpriteProps {
  config: RobotCosmetics;
  direction?: Direction;
  size?: number;
  showDirectionBadge?: boolean;
  is3D?: boolean;
  className?: string;
}

const DIR_ROTATION: Record<Direction, number> = {
  N: -90,
  E: 0,
  S: 90,
  W: 180,
};

const DIR_INFO: Record<Direction, { name: string; arrow: string; badgeBg: string }> = {
  N: { name: 'เหนือ', arrow: '⬆', badgeBg: 'bg-[#5658E5]' },
  E: { name: 'ออก', arrow: '➡', badgeBg: 'bg-[#0284C7]' },
  S: { name: 'ใต้', arrow: '⬇', badgeBg: 'bg-[#10B981]' },
  W: { name: 'ตก', arrow: '⬅', badgeBg: 'bg-[#D97706]' },
};

export const RobotSprite: React.FC<RobotSpriteProps> = ({
  config,
  direction = 'E',
  size = 56,
  showDirectionBadge = false,
  is3D = false,
  className = '',
}) => {
  const palette = CHASSIS_PALETTE[config.chassis] ?? CHASSIS_PALETTE.mint;
  const arrowAngle = DIR_ROTATION[direction];
  const dirMeta = DIR_INFO[direction];

  // Render hat according to facing direction
  const renderHat = (dir: Direction) => {
    if (config.hat === 'none') {
      return (
        <g>
          <line
            x1={dir === 'E' ? '42' : dir === 'W' ? '38' : '40'}
            y1="20"
            x2={dir === 'E' ? '46' : dir === 'W' ? '34' : '40'}
            y2="10"
            stroke={palette.stroke}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle
            cx={dir === 'E' ? '47' : dir === 'W' ? '33' : '40'}
            cy="8"
            r="4.5"
            fill="#FB7185"
            stroke={palette.stroke}
            strokeWidth="2"
          />
        </g>
      );
    }

    if (config.hat === 'cap') {
      if (dir === 'N') {
        return (
          <g>
            <path d="M22 24C22 14 30 9 40 9C50 9 58 14 58 24H22Z" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2.5" />
            <path d="M30 20C34 18 46 18 50 20" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      }
      return (
        <g>
          <path d="M22 24C22 14 30 9 40 9C50 9 58 14 58 24H22Z" fill="#60A5FA" stroke="#1E3A8A" strokeWidth="2.5" />
          <path d="M52 20H68C68 23.5 64 25 56 25H48L52 20Z" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2.2" />
        </g>
      );
    }

    if (config.hat === 'cat_ears') {
      return (
        <g>
          <path d="M22 25L18 9L33 19Z" fill="#F9A8D4" stroke="#9D174D" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M58 25L62 9L47 19Z" fill="#F9A8D4" stroke="#9D174D" strokeWidth="2.4" strokeLinejoin="round" />
          {dir !== 'N' && (
            <>
              <path d="M23 22L21 14L29 19Z" fill="#FCE7F3" />
              <path d="M57 22L59 14L51 19Z" fill="#FCE7F3" />
            </>
          )}
        </g>
      );
    }

    if (config.hat === 'headphones') {
      return (
        <g>
          <path d="M16 40C16 20 26 12 40 12C54 12 64 20 64 40" stroke="#7C3AED" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="10" y="34" width="9" height="17" rx="4.5" fill="#A78BFA" stroke="#4C1D95" strokeWidth="2.2" />
          <rect x="61" y="34" width="9" height="17" rx="4.5" fill="#A78BFA" stroke="#4C1D95" strokeWidth="2.2" />
        </g>
      );
    }

    if (config.hat === 'crown') {
      return (
        <g>
          <path d="M24 23L27 10L35 17L40 8L45 17L53 10L56 23H24Z" fill="#FDE047" stroke="#A16207" strokeWidth="2.4" strokeLinejoin="round" />
          {dir !== 'N' && <circle cx="40" cy="18" r="2.2" fill="#F43F5E" />}
        </g>
      );
    }

    if (config.hat === 'halo') {
      return (
        <ellipse cx="40" cy="11" rx="16" ry="4.5" stroke="#38BDF8" strokeWidth="3.5" fill="#E0F2FE" fillOpacity="0.65" />
      );
    }

    return null;
  };

  // Render front-facing visor eyes
  const renderFrontEyes = () => {
    if (config.visor === 'happy') {
      return (
        <g>
          <path d="M31 41C32.2 38.5 34.8 38.5 36 41" stroke="#67E8F9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M44 41C45.2 38.5 47.8 38.5 49 41" stroke="#67E8F9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M37 45C38.5 47 41.5 47 43 45" stroke="#67E8F9" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    }
    if (config.visor === 'star') {
      return (
        <g>
          <circle cx="33.5" cy="40.5" r="3" fill="#FDE047" />
          <circle cx="46.5" cy="40.5" r="3" fill="#FDE047" />
          <path d="M37 46C39 47.5 41 47.5 43 46" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    }
    if (config.visor === 'cyber') {
      return (
        <g>
          <rect x="29" y="38.5" width="22" height="5" rx="2.5" fill="#34D399" />
          <rect x="33" y="40" width="6" height="2" rx="1" fill="#ECFDF5" />
        </g>
      );
    }
    if (config.visor === 'wink') {
      return (
        <g>
          <circle cx="33.5" cy="40.5" r="2.8" fill="#FDA4AF" />
          <path d="M44 41L49 41" stroke="#FDA4AF" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M37 45.5C38.5 47.5 41.5 47.5 43 45.5" stroke="#FDA4AF" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    }
    return null;
  };

  // Render side-profile eyes (facing right / East)
  const renderSideEyes = () => {
    if (config.visor === 'happy') {
      return (
        <g>
          <path d="M47 41C48.2 38.5 51 38.5 52.5 41" stroke="#67E8F9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M48 45C50 46.5 53 46.5 54.5 45" stroke="#67E8F9" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    }
    if (config.visor === 'star') {
      return (
        <g>
          <circle cx="50" cy="40.5" r="3.2" fill="#FDE047" />
          <path d="M48 45.5C50.5 47 53 47 54.5 45.5" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    }
    if (config.visor === 'cyber') {
      return (
        <g>
          <rect x="42" y="38.5" width="14" height="5" rx="2.5" fill="#34D399" />
          <rect x="48" y="40" width="5" height="2" rx="1" fill="#ECFDF5" />
        </g>
      );
    }
    return (
      <g>
        <circle cx="50" cy="40.5" r="2.8" fill="#FDA4AF" />
        <path d="M48 45.5C50.5 47 53 47 54.5 45.5" stroke="#FDA4AF" strokeWidth="2" strokeLinecap="round" />
      </g>
    );
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none aspect-square ${className}`}
      style={{
        width: size,
        height: size,
        maxWidth: '100%',
        maxHeight: '100%',
        transform: is3D ? 'rotateX(-12deg) translateY(-2px)' : 'none',
        transformOrigin: '50% 85%',
        transition: 'transform 0.25s ease',
      }}
    >
      <svg
        viewBox="0 0 80 80"
        className="w-full h-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Subtle Ground Direction Pointer Chevron */}
        <g transform={`rotate(${arrowAngle} 40 70)`}>
          <path
            d="M58 70 L48 64 L51 70 L48 76 Z"
            fill="#5658E5"
            fillOpacity="0.85"
          />
        </g>

        {/* Ambient Ground Shadow */}
        <ellipse cx="40" cy="71" rx="20" ry="5" fill="#1E293B" fillOpacity="0.14" />

        {/* =========================================================================
            DIRECTIONAL CHARACTER RENDERING (N, E, S, W)
            ========================================================================= */}

        {/* 1. FACING SOUTH (Front View) */}
        {direction === 'S' && (
          <g>
            {renderHat('S')}
            {/* Side Wheels */}
            <rect x="14" y="42" width="7" height="16" rx="3.5" fill={palette.accent} stroke={palette.stroke} strokeWidth="2.2" />
            <rect x="59" y="42" width="7" height="16" rx="3.5" fill={palette.accent} stroke={palette.stroke} strokeWidth="2.2" />
            {/* Main Rounded Chassis */}
            <rect x="19" y="21" width="42" height="44" rx="16" fill={palette.body} stroke={palette.stroke} strokeWidth="2.8" />
            {/* Top Highlight */}
            <path d="M29 26H51" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.7" />
            {/* Visor */}
            <rect x="25" y="31" width="30" height="20" rx="8" fill="#1E293B" stroke={palette.stroke} strokeWidth="1.8" />
            {renderFrontEyes()}
            {/* Chest Core Indicator */}
            <rect x="33" y="55" width="14" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
        )}

        {/* 2. FACING NORTH (Back View) */}
        {direction === 'N' && (
          <g>
            {renderHat('N')}
            {/* Side Wheels */}
            <rect x="14" y="42" width="7" height="16" rx="3.5" fill={palette.accent} stroke={palette.stroke} strokeWidth="2.2" />
            <rect x="59" y="42" width="7" height="16" rx="3.5" fill={palette.accent} stroke={palette.stroke} strokeWidth="2.2" />
            {/* Main Rounded Chassis (Back) */}
            <rect x="19" y="21" width="42" height="44" rx="16" fill={palette.body} stroke={palette.stroke} strokeWidth="2.8" />
            {/* Back Armor Tech Plate */}
            <rect x="26" y="28" width="28" height="26" rx="6" fill="#F8FAFC" stroke={palette.stroke} strokeWidth="2" />
            {/* Glowing Power Reactor Core on Back */}
            <circle cx="40" cy="41" r="8" fill="#1E293B" stroke={palette.accent} strokeWidth="2.5" />
            <circle cx="40" cy="41" r="4.5" fill="#38BDF8" />
            <circle cx="40" cy="41" r="2" fill="#FFFFFF" />
            {/* Twin Rocket Boosters at Base */}
            <rect x="27" y="58" width="9" height="6" rx="2" fill="#475569" stroke={palette.stroke} strokeWidth="1.5" />
            <rect x="44" y="58" width="9" height="6" rx="2" fill="#475569" stroke={palette.stroke} strokeWidth="1.5" />
          </g>
        )}

        {/* 3. FACING EAST (3/4 Profile Right) */}
        {direction === 'E' && (
          <g>
            {renderHat('E')}
            {/* Left Wheel (background) */}
            <rect x="15" y="44" width="6" height="14" rx="3" fill={palette.accent} stroke={palette.stroke} strokeWidth="1.8" opacity="0.6" />
            {/* Main Chassis (3/4 angle) */}
            <rect x="20" y="21" width="40" height="44" rx="16" fill={palette.body} stroke={palette.stroke} strokeWidth="2.8" />
            {/* Top highlight */}
            <path d="M30 26H52" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.7" />
            {/* Visor positioned right */}
            <path
              d="M36 31 H56 C59 31 62 34 62 38 V44 C62 48 59 51 56 51 H36 C34 51 32 49 32 47 V35 C32 33 34 31 36 31 Z"
              fill="#1E293B"
              stroke={palette.stroke}
              strokeWidth="1.8"
            />
            {renderSideEyes()}
            {/* Prominent Drive Wheel (foreground) */}
            <rect x="25" y="46" width="12" height="18" rx="6" fill={palette.accent} stroke={palette.stroke} strokeWidth="2.4" />
            <circle cx="31" cy="55" r="2.5" fill="#FFFFFF" fillOpacity="0.8" />
            {/* Side Thruster Port */}
            <rect x="18" y="54" width="4" height="6" rx="1.5" fill="#475569" />
          </g>
        )}

        {/* 4. FACING WEST (3/4 Profile Left - mirrored for symmetry) */}
        {direction === 'W' && (
          <g transform="translate(80, 0) scale(-1, 1)">
            {renderHat('W')}
            {/* Left Wheel (background) */}
            <rect x="15" y="44" width="6" height="14" rx="3" fill={palette.accent} stroke={palette.stroke} strokeWidth="1.8" opacity="0.6" />
            {/* Main Chassis (3/4 angle) */}
            <rect x="20" y="21" width="40" height="44" rx="16" fill={palette.body} stroke={palette.stroke} strokeWidth="2.8" />
            {/* Top highlight */}
            <path d="M30 26H52" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.7" />
            {/* Visor positioned right (which mirrors to left) */}
            <path
              d="M36 31 H56 C59 31 62 34 62 38 V44 C62 48 59 51 56 51 H36 C34 51 32 49 32 47 V35 C32 33 34 31 36 31 Z"
              fill="#1E293B"
              stroke={palette.stroke}
              strokeWidth="1.8"
            />
            {renderSideEyes()}
            {/* Prominent Drive Wheel */}
            <rect x="25" y="46" width="12" height="18" rx="6" fill={palette.accent} stroke={palette.stroke} strokeWidth="2.4" />
            <circle cx="31" cy="55" r="2.5" fill="#FFFFFF" fillOpacity="0.8" />
            {/* Side Thruster Port */}
            <rect x="18" y="54" width="4" height="6" rx="1.5" fill="#475569" />
          </g>
        )}
      </svg>

      {/* Discrete Corner Direction Arrow Indicator (Clean 16px circle, never obscures robot) */}
      {showDirectionBadge && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full ${dirMeta.badgeBg} text-white flex items-center justify-center shadow-xs border-[1.5px] border-white`}
          aria-label={`ทิศ${dirMeta.name}`}
          title={`ทิศ${dirMeta.name}`}
        >
          <span className="text-[9px] sm:text-[10px] font-black leading-none">{dirMeta.arrow}</span>
        </span>
      )}
    </div>
  );
};

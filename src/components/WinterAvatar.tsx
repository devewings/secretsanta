import React from 'react';
import { AVATAR_OPTIONS } from '../data/defaultTeam';
import type { AvatarId } from '../types/secretSanta';

interface WinterAvatarProps {
  avatar: AvatarId;
  size?: number;
  className?: string;
}

export const WinterAvatar: React.FC<WinterAvatarProps> = ({
  avatar,
  size = 44,
  className = '',
}) => {
  const option = AVATAR_OPTIONS.find((a) => a.id === avatar) ?? AVATAR_OPTIONS[0];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 rounded-full ${className}`}
      role="img"
      aria-label={`${option.label} avatar`}
    >
      <circle cx="32" cy="32" r="31" fill={option.bgTint} stroke="#FFFFFF" strokeWidth="2" />

      {avatar === 'santa' && (
        <g>
          {/* Beard & Shoulders */}
          <path d="M14 55C14 45 22 40 32 40C42 40 50 45 50 55" fill="#F0544F" />
          <path d="M18 33C18 45 24 51 32 51C40 51 46 45 46 33Z" fill="#FFFFFF" />
          {/* Face */}
          <circle cx="32" cy="30" r="11" fill="#FCD5BE" />
          {/* Rosy cheeks */}
          <circle cx="26.5" cy="32" r="2.2" fill="#F48A84" opacity="0.65" />
          <circle cx="37.5" cy="32" r="2.2" fill="#F48A84" opacity="0.65" />
          {/* Eyes */}
          <circle cx="28" cy="28.5" r="1.5" fill="#1C2C3B" />
          <circle cx="36" cy="28.5" r="1.5" fill="#1C2C3B" />
          {/* Mustache */}
          <path
            d="M25 34.5C27 32.5 30 33 32 34.8C34 33 37 32.5 39 34.5C37.5 36.8 34.2 37 32 35.8C29.8 37 26.5 36.8 25 34.5Z"
            fill="#FFFFFF"
          />
          <circle cx="32" cy="32" r="2.1" fill="#F0544F" />
          {/* Hat */}
          <path d="M19 24C21 13 30 9 43 13C45 15 47 18 48 22L19 24Z" fill="#F0544F" />
          <rect x="17" y="21" width="30" height="5.5" rx="2.75" fill="#FFFFFF" />
          <circle cx="47.5" cy="18.5" r="3.5" fill="#FFFFFF" />
        </g>
      )}

      {avatar === 'snowman' && (
        <g>
          {/* Body */}
          <circle cx="32" cy="48" r="13" fill="#FFFFFF" stroke="#CFE5F5" strokeWidth="1.2" />
          <circle cx="32" cy="30" r="10.5" fill="#FFFFFF" stroke="#CFE5F5" strokeWidth="1.2" />
          {/* Scarf */}
          <path d="M22 38C26 40.5 38 40.5 42 38L41 42C36 44 28 44 23 42Z" fill="#F0544F" />
          <path d="M35 40L39 49L34 50L32 41Z" fill="#D9413C" />
          {/* Top Hat */}
          <rect x="20" y="19" width="24" height="3.5" rx="1.75" fill="#1F364D" />
          <rect x="24" y="10" width="16" height="9.5" rx="2" fill="#1F364D" />
          <rect x="24" y="16.5" width="16" height="2.5" fill="#F0544F" />
          {/* Eyes & Smile */}
          <circle cx="28.5" cy="28" r="1.5" fill="#1C2C3B" />
          <circle cx="35.5" cy="28" r="1.5" fill="#1C2C3B" />
          <path d="M32 30L40 31.8L32 33Z" fill="#F58231" />
          <circle cx="29" cy="34.5" r="0.9" fill="#1C2C3B" />
          <circle cx="32" cy="35.3" r="0.9" fill="#1C2C3B" />
          <circle cx="35" cy="34.5" r="0.9" fill="#1C2C3B" />
          {/* Buttons */}
          <circle cx="32" cy="46.5" r="1.4" fill="#1F364D" />
          <circle cx="32" cy="51.5" r="1.4" fill="#1F364D" />
        </g>
      )}

      {avatar === 'polar-bear' && (
        <g>
          {/* Ears */}
          <circle cx="20.5" cy="20" r="5" fill="#FFFFFF" stroke="#C5DDF0" strokeWidth="1.2" />
          <circle cx="43.5" cy="20" r="5" fill="#FFFFFF" stroke="#C5DDF0" strokeWidth="1.2" />
          <circle cx="20.5" cy="20" r="2.5" fill="#F4C7C3" />
          <circle cx="43.5" cy="20" r="2.5" fill="#F4C7C3" />
          {/* Shoulders & Scarf */}
          <path d="M16 56C16 46 23 41 32 41C41 41 48 46 48 56" fill="#FFFFFF" stroke="#C5DDF0" strokeWidth="1.2" />
          <path d="M21 41C25 43.5 39 43.5 43 41L41 46C36 48 28 48 23 46Z" fill="#4BA3E3" />
          {/* Head */}
          <circle cx="32" cy="30" r="13.5" fill="#FFFFFF" stroke="#C5DDF0" strokeWidth="1.2" />
          {/* Snout */}
          <ellipse cx="32" cy="34.5" rx="6" ry="4.6" fill="#EEF6FC" />
          <ellipse cx="32" cy="33" rx="2.6" ry="1.8" fill="#1F364D" />
          <path d="M29.5 36.2C30.8 37.5 33.2 37.5 34.5 36.2" stroke="#1F364D" strokeWidth="1.4" strokeLinecap="round" />
          {/* Eyes & Cheeks */}
          <circle cx="26.5" cy="28.5" r="1.6" fill="#1F364D" />
          <circle cx="37.5" cy="28.5" r="1.6" fill="#1F364D" />
          <circle cx="24.5" cy="32" r="2" fill="#F48A84" opacity="0.45" />
          <circle cx="39.5" cy="32" r="2" fill="#F48A84" opacity="0.45" />
        </g>
      )}

      {avatar === 'penguin' && (
        <g>
          {/* Body */}
          <ellipse cx="32" cy="44" rx="14" ry="13" fill="#1F3B57" />
          <ellipse cx="32" cy="46" rx="9" ry="10" fill="#FFFFFF" />
          {/* Head */}
          <circle cx="32" cy="27" r="12.5" fill="#1F3B57" />
          {/* White face patches */}
          <circle cx="27.5" cy="27.5" r="5" fill="#FFFFFF" />
          <circle cx="36.5" cy="27.5" r="5" fill="#FFFFFF" />
          <rect x="26" y="27.5" width="12" height="7.5" rx="4" fill="#FFFFFF" />
          {/* Eyes */}
          <circle cx="27.5" cy="26.8" r="1.6" fill="#13263A" />
          <circle cx="36.5" cy="26.8" r="1.6" fill="#13263A" />
          {/* Beak */}
          <path d="M29 30.5L35 30.5L32 34.8Z" fill="#F59E0B" />
          {/* Earmuffs */}
          <path d="M19 25C19 16 25 12 32 12C39 12 45 16 45 25" stroke="#F0544F" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="19" cy="26.5" r="3.6" fill="#F0544F" />
          <circle cx="45" cy="26.5" r="3.6" fill="#F0544F" />
          {/* Scarf */}
          <path d="M22 37.5C26 39.5 38 39.5 42 37.5L40.5 41.5C35.5 43 28.5 43 23.5 41.5Z" fill="#F0544F" />
        </g>
      )}

      {avatar === 'reindeer' && (
        <g>
          {/* Antlers */}
          <path d="M24 20C21 15 19 11 18 8M21 14L16 14M22 17L24 12" stroke="#7C4D30" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M40 20C43 15 45 11 46 8M43 14L48 14M42 17L40 12" stroke="#7C4D30" strokeWidth="2.4" strokeLinecap="round" />
          {/* Ears */}
          <ellipse cx="19" cy="26" rx="4.5" ry="2.6" transform="rotate(-20 19 26)" fill="#B8734B" />
          <ellipse cx="45" cy="26" rx="4.5" ry="2.6" transform="rotate(20 45 26)" fill="#B8734B" />
          {/* Shoulders & Scarf */}
          <path d="M17 55C17 46 24 42 32 42C40 42 47 46 47 55" fill="#A6653E" />
          <path d="M22 41.5C27 43.5 37 43.5 42 41.5L40 45.5C35 47 29 47 24 45.5Z" fill="#2D8A61" />
          {/* Head */}
          <circle cx="32" cy="30" r="12" fill="#C47E54" />
          {/* Muzzle */}
          <ellipse cx="32" cy="35" rx="7" ry="5" fill="#F2D7C0" />
          {/* Eyes */}
          <circle cx="27" cy="28" r="1.6" fill="#1F2937" />
          <circle cx="37" cy="28" r="1.6" fill="#1F2937" />
          {/* Bright Coral Nose */}
          <circle cx="32" cy="33.5" r="3.2" fill="#F0544F" />
          <circle cx="31" cy="32.4" r="0.9" fill="#FFFFFF" opacity="0.7" />
          <path d="M29.5 37.5C30.8 38.6 33.2 38.6 34.5 37.5" stroke="#6B3D24" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}

      {avatar === 'elf' && (
        <g>
          {/* Pointy Ears */}
          <path d="M19 29L13 25L19 33Z" fill="#FCD5BE" />
          <path d="M45 29L51 25L45 33Z" fill="#FCD5BE" />
          {/* Tunic & Collar */}
          <path d="M16 55C16 45 23 41 32 41C41 41 48 45 48 55" fill="#2D8A61" />
          <path d="M22 41L27 46L32 42L37 46L42 41Z" fill="#F0544F" />
          {/* Head */}
          <circle cx="32" cy="31" r="11" fill="#FCD5BE" />
          {/* Eyes & Smile */}
          <circle cx="28" cy="30" r="1.5" fill="#1C2C3B" />
          <circle cx="36" cy="30" r="1.5" fill="#1C2C3B" />
          <circle cx="25.5" cy="33" r="2" fill="#F48A84" opacity="0.55" />
          <circle cx="38.5" cy="33" r="2" fill="#F48A84" opacity="0.55" />
          <path d="M29 35C30.5 36.8 33.5 36.8 35 35" stroke="#8C4A3A" strokeWidth="1.5" strokeLinecap="round" />
          {/* Elf Hat */}
          <path d="M20 24L32 9L44 24Z" fill="#2D8A61" />
          <rect x="19" y="21.5" width="26" height="4.5" rx="2.25" fill="#F0544F" />
          <circle cx="32" cy="9" r="2.6" fill="#F5B731" />
        </g>
      )}

      {avatar === 'gingerbread' && (
        <g>
          {/* Shoulders */}
          <path d="M16 55C16 45 23 40 32 40C41 40 48 45 48 55" fill="#C47842" />
          {/* Bowtie */}
          <path d="M26 42L32 44.5L26 47Z" fill="#F0544F" />
          <path d="M38 42L32 44.5L38 47Z" fill="#F0544F" />
          <circle cx="32" cy="44.5" r="1.6" fill="#D93D38" />
          {/* Frosting Buttons */}
          <circle cx="32" cy="50.5" r="1.8" fill="#FFFFFF" />
          {/* Head */}
          <circle cx="32" cy="28" r="12.5" fill="#C47842" />
          {/* Frosting Hair Wave */}
          <path
            d="M21 24C23 21 26 23 28 21C30 19 34 19 36 21C38 23 41 21 43 24"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          {/* Eyes & Cheeks */}
          <circle cx="27.5" cy="27.5" r="1.8" fill="#FFFFFF" />
          <circle cx="36.5" cy="27.5" r="1.8" fill="#FFFFFF" />
          <circle cx="27.5" cy="27.5" r="0.8" fill="#2D1B0F" />
          <circle cx="36.5" cy="27.5" r="0.8" fill="#2D1B0F" />
          <circle cx="24.5" cy="31" r="2" fill="#F0544F" opacity="0.65" />
          <circle cx="39.5" cy="31" r="2" fill="#F0544F" opacity="0.65" />
          {/* Smile */}
          <path
            d="M27.5 32.5C29.5 35.5 34.5 35.5 36.5 32.5"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
};

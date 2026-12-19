import React from 'react';
import { HeroClassId } from '../game/types';

export const AttributeGem: React.FC<{ attribute: string; className?: string }> = ({
  attribute,
  className = 'w-4 h-4',
}) => {
  if (attribute === 'Сила') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none">
        <polygon points="10,2 18,10 10,18 2,10" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.6" />
        <polygon points="10,5.2 14.8,10 10,14.8 5.2,10" fill="#ef4444" />
      </svg>
    );
  }
  if (attribute === 'Ловкость') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none">
        <polygon points="10,2 18,10 10,18 2,10" fill="#064e3b" stroke="#34d399" strokeWidth="1.6" />
        <polygon points="10,5.2 14.8,10 10,14.8 5.2,10" fill="#10b981" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none">
      <polygon points="10,2 18,10 10,18 2,10" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1.6" />
      <polygon points="10,5.2 14.8,10 10,14.8 5.2,10" fill="#3b82f6" />
    </svg>
  );
};

export const HeroEmblem: React.FC<{ classId: HeroClassId; team?: 'radiant' | 'dire'; className?: string }> = ({
  classId,
  team = 'radiant',
  className = 'w-8 h-8',
}) => {
  const radiantAccent: Record<HeroClassId, string> = {
    paladin: '#f5c542',
    mage: '#38bdf8',
    ranger: '#34d399',
    berserker: '#fb7185',
    assassin: '#c084fc',
    warlock: '#2dd4bf',
  };
  const accent = team === 'radiant' ? radiantAccent[classId] : '#f87171';
  if (classId === 'paladin') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none">
        <path d="M18 4L29 9V18C29 25 24 29.5 18 32C12 29.5 7 25 7 18V9L18 4Z" fill="#1e293b" stroke={accent} strokeWidth="2.2" />
        <path d="M18 9V25M12.5 15H23.5" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (classId === 'mage') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none">
        <polygon points="18,4 28,18 18,32 8,18" fill="#172033" stroke={accent} strokeWidth="2.2" />
        <circle cx="18" cy="18" r="5" fill={accent} />
        <path d="M18 8V12M18 24V28" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (classId === 'berserker') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none">
        <path d="M18 5V31" stroke="#cbd5e1" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M18 9C12 7 7 10 6 16C7 21 12 22 18 19Z" fill={`${accent}44`} stroke={accent} strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M18 9C24 7 29 10 30 16C29 21 24 22 18 19Z" fill={`${accent}44`} stroke={accent} strokeWidth="2.1" strokeLinejoin="round" />
        <circle cx="18" cy="14" r="2.2" fill={accent} />
      </svg>
    );
  }
  if (classId === 'assassin') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none">
        <path d="M8 28L26 10M28 8L22 10L26 14L28 8Z" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M28 28L10 10M8 8L14 10L10 14L8 8Z" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 21L15 25M25 21L21 25" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (classId === 'warlock') {
    return (
      <svg viewBox="0 0 36 36" className={className} fill="none">
        <path d="M24 6C13 6 7 13 8 22C9 27 12 30 16 31C11 27 11 20 15 14C18 10 22 8 28 8C27 7 25.5 6 24 6Z" fill={`${accent}44`} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="21" cy="20" r="4.2" fill={accent} />
        <circle cx="21" cy="20" r="7" stroke={accent} strokeWidth="1.4" strokeDasharray="2.5 2.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none">
      <path d="M11 6C21 10 21 26 11 30" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M11 7V29" stroke="#cbd5e1" strokeWidth="1.4" />
      <path d="M10 18H28M23 13L29 18L23 23" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const AbilityIcon: React.FC<{ id: string; color: string; className?: string }> = ({
  id,
  color,
  className = 'w-6 h-6',
}) => {
  switch (id) {
    case 'hammer':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <rect x="6" y="4" width="12" height="7" rx="1.5" fill={color} />
          <path d="M12 11V20" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'aegis':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 3L20 6.5V12.5C20 16.8 16.5 20 12 21.5C7.5 20 4 16.8 4 12.5V6.5L12 3Z" stroke={color} strokeWidth="2.2" fill={`${color}33`} />
          <circle cx="12" cy="12" r="2.5" fill={color} />
        </svg>
      );
    case 'charge':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M4 12H18M13 6L19 12L13 18" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 7H9M4 17H9" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'wrath':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 2V17" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="12" cy="19" rx="7" ry="2.5" stroke={color} strokeWidth="2" fill={`${color}44`} />
          <path d="M6 6L9 9M18 6L15 9" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'frost':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 3V21M3 12H21M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="3" fill={color} />
        </svg>
      );
    case 'chain':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M14 2L6 13H12L10 22L18 11H12L14 2Z" fill={color} />
        </svg>
      );
    case 'blink':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="7" stroke={color} strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="3" fill={color} />
        </svg>
      );
    case 'meteor':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="9" cy="15" r="5" fill={color} />
          <path d="M12 11L20 3M14 14L21 7M9 10L16 3" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'volley':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M4 18L19 5M4 12H20M4 6L19 19" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'snare':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="7.5" stroke={color} strokeWidth="2" />
          <path d="M7 12L12 7L17 12L12 17L7 12Z" fill={`${color}55`} stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'evade':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M5 17C8 9 13 6 19 6" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15 3L20 6L16 10" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'whirlwind':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 4A8 8 0 1 1 5.2 16" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M3 12L5.2 16.5L9.5 14.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.8" fill={color} />
        </svg>
      );
    case 'bloodroar':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 3C8 7 6 11 6 14A6 6 0 0 0 18 14C18 11 16 7 12 3Z" fill={`${color}44`} stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <path d="M12 10L13.5 13H10.5L12 17" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'leap':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M4 17C6 8 13 6 19 10" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15 11L20 11L18 6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="18" cy="18" rx="4" ry="1.8" stroke={color} strokeWidth="1.8" fill={`${color}44`} />
        </svg>
      );
    case 'earthquake':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M2 16H7L10 8L13 18L16 11L18 16H22" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 20H20" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case 'shuriken':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill={`${color}44`} stroke={color} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2" fill={color} />
        </svg>
      );
    case 'shadowstep':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M5 17C8 10 14 7 20 7" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 2.5" />
          <circle cx="6" cy="17" r="2.2" stroke={color} strokeWidth="1.8" />
          <circle cx="18" cy="7" r="3" fill={color} />
        </svg>
      );
    case 'mark':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="7" stroke={color} strokeWidth="2" />
          <path d="M12 2V6M12 18V22M2 12H6M18 12H22" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.5" fill={color} />
        </svg>
      );
    case 'bladestorm':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M4 20L19 5M20 20L5 5" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="12" cy="12" r="6.5" stroke={color} strokeWidth="1.8" strokeDasharray="3 2" />
        </svg>
      );
    case 'soulbolt':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="5" fill={color} />
          <path d="M12 3C16 5 19 8 19 12M5 12C5 16 8 19 12 21" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'curse':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="11" r="6.5" fill={`${color}33`} stroke={color} strokeWidth="2" />
          <circle cx="9.5" cy="10.5" r="1.2" fill={color} />
          <circle cx="14.5" cy="10.5" r="1.2" fill={color} />
          <path d="M9.5 18V20M12 17.5V20.5M14.5 18V20" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'veil':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 3L19 8V14C19 18 16 20 12 21C8 20 5 18 5 14V8L12 3Z" stroke={color} strokeWidth="2" strokeDasharray="3 2" fill={`${color}33`} />
          <path d="M9 12L12 9L15 12L12 15L9 12Z" fill={color} />
        </svg>
      );
    case 'doom':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <polygon points="12,2 21,12 12,22 3,12" fill={`${color}33`} stroke={color} strokeWidth="2" />
          <path d="M12 6V18M7 12H17" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.6" fill={color} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="8" stroke={color} strokeWidth="2" strokeDasharray="4 2" />
          <path d="M12 4L14 12L12 20L10 12L12 4Z" fill={color} />
        </svg>
      );
  }
};

export const ItemIcon: React.FC<{ id: string; color: string; className?: string }> = ({
  id,
  color,
  className = 'w-5 h-5',
}) => {
  switch (id) {
    case 'boots':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M8 5H13V13L19 16V19H6V14L8 12V5Z" fill={color} />
        </svg>
      );
    case 'blade':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M19 4L9 14M6 17L4 19M8 12L12 16" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15 4H19V8" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 3L19 6.5V12C19 16.5 15.8 19.6 12 21C8.2 19.6 5 16.5 5 12V6.5L12 3Z" fill={`${color}44`} stroke={color} strokeWidth="2" />
        </svg>
      );
    case 'orb':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="7" fill={`${color}44`} stroke={color} strokeWidth="2" />
          <circle cx="10" cy="10" r="2" fill="#e0e7ff" />
        </svg>
      );
    case 'crit':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 3L14.5 9.5L21 12L14.5 14.5L12 21L9.5 14.5L3 12L9.5 9.5L12 3Z" fill={color} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M7 5L12 19L17 5C14 8 10 8 7 5Z" fill={color} />
        </svg>
      );
  }
};

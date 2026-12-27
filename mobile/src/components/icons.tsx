import React from 'react';
import Svg, {Circle, Path, Rect} from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export function CompassIcon({size = 24, color = '#222'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M15.5 8.5 13.3 13.3 8.5 15.5 10.7 10.7Z" fill={color} />
    </Svg>
  );
}

export function SearchIcon({size = 24, color = '#222'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={10.5} cy={10.5} r={6.5} stroke={color} strokeWidth={2} />
      <Path d="M15.5 15.5 21 21" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function SparkleIcon({size = 24, color = '#222'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M10 3 12 9.5 18.5 11.5 12 13.5 10 20 8 13.5 1.5 11.5 8 9.5Z" />
      <Path d="M18 3 19 6 22 7 19 8 18 11 17 8 14 7 17 6Z" />
    </Svg>
  );
}

export function BookIcon({size = 18, color = '#fff'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 5.5C6 4.5 9 4.8 12 6.5 15 4.8 18 4.5 21 5.5V19C18 18 15 18.3 12 20 9 18.3 6 18 3 19Z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M12 6.5V20" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function PeopleIcon({size = 18, color = '#fff'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Circle cx={9} cy={8} r={3.2} />
      <Circle cx={17} cy={9} r={2.6} />
      <Path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5Z" />
      <Path d="M15.5 14c3 0 5.5 1.8 5.5 5h-4.2c0-2-.5-3.6-1.3-5Z" />
    </Svg>
  );
}

export function BuildingIcon({size = 18, color = '#fff'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={5} y={3} width={14} height={18} rx={1.5} stroke={color} strokeWidth={2} />
      <Path d="M9 8h2M13 8h2M9 12h2M13 12h2M10.5 21v-4h3v4" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function LayersIcon({size = 20, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3l9 5-9 5-9-5z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M3 13l9 5 9-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function LocateIcon({size = 20, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 11l18-8-8 18-2-8z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function CubeIcon({size = 20, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2l8 4.5v9L12 20l-8-4.5v-9z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M4 6.5l8 4.5 8-4.5M12 11v9" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function CloseIcon({size = 18, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function PinIcon({size = 16, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Circle cx={12} cy={9} r={2.5} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function ArrowUpIcon({size = 24, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 20V4M6 10l6-6 6 6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function RouteIcon({size = 18, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={6} cy={19} r={2} stroke={color} strokeWidth={2} />
      <Circle cx={18} cy={5} r={2} stroke={color} strokeWidth={2} />
      <Path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ScanIcon({size = 22, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 16V8M9 11l3-3 3 3" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function WifiIcon({size = 14, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={12} cy={19.5} r={1} fill={color} />
    </Svg>
  );
}

export function StairsIcon({size = 14, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 20h5v-5h5v-5h6V4" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function SendIcon({size = 18, color = '#fff'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 19V5M6 11l6-6 6 6" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function BackIcon({size = 20, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M15 5l-7 7 7 7" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function EyeIcon({size = 20, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function EyeOffIcon({size = 20, color = '#111827'}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

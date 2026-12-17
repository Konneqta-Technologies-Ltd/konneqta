/**
 * Social platforms — the catalogue, link resolver and helpers now live in
 * @konneqta/shared/lib/social-platforms (the single source shared with the
 * mobile app: same ids / labels / placeholders / shorthand rules). This file
 * keeps the WEB's renderer-specific react-icons map and the PLATFORM_MAP
 * shape (platform.icon) every card / edit surface consumes.
 */
import type { IconType } from "react-icons";
import {
  FaEnvelope,
  FaFacebook,
  FaGithub,
  FaInstagram,
  FaLink,
  FaLinkedin,
  FaReddit,
  FaSnapchat,
  FaTelegram,
  FaTiktok,
  FaWeixin,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { SiCalendly } from "react-icons/si";
import { TbWorld } from "react-icons/tb";

import {
  SOCIAL_PLATFORM_META,
  type SocialPlatformMeta,
} from "@konneqta/shared/lib/social-platforms";

export {
  PLATFORM_META_MAP,
  platformCaption,
  prepareSocialLinks,
  resolveSocialLinkInput,
} from "@konneqta/shared/lib/social-platforms";
export type {
  PreparedLinks,
  PreparedSocialLink,
  SocialPlatformMeta,
} from "@konneqta/shared/lib/social-platforms";

/** Web brand glyph per platform id (falls back to a globe for web/unknown). */
const PLATFORM_ICONS: Record<string, IconType> = {
  website: TbWorld,
  linkedin: FaLinkedin,
  github: FaGithub,
  twitter: FaXTwitter,
  instagram: FaInstagram,
  youtube: FaYoutube,
  tiktok: FaTiktok,
  facebook: FaFacebook,
  reddit: FaReddit,
  telegram: FaTelegram,
  snapchat: FaSnapchat,
  wechat: FaWeixin,
  whatsapp: FaWhatsapp,
  calendly: SiCalendly,
  email: FaEnvelope,
  other: FaLink,
};

export type SocialPlatform = SocialPlatformMeta & { icon: IconType };

/**
 * Catalogue of platforms users can attach to their profile — order comes
 * from the shared catalogue (the onboarding dropdown order).
 */
export const SOCIAL_PLATFORMS: SocialPlatform[] = SOCIAL_PLATFORM_META.map(
  (p) => ({ ...p, icon: PLATFORM_ICONS[p.id] ?? TbWorld })
);

export const PLATFORM_MAP: Record<string, SocialPlatform> = Object.fromEntries(
  SOCIAL_PLATFORMS.map((p) => [p.id, p])
);

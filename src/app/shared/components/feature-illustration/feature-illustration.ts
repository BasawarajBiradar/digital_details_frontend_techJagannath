import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type IllustrationKind =
  | 'student-portal'
  | 'teacher-portal'
  | 'school-admin'
  | 'super-admin'
  | 'attendance'
  | 'homework'
  | 'notices'
  | 'grades'
  | 'bus-tracking'
  | 'elearning'
  | 'nfc';

@Component({
  selector: 'app-feature-illustration',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      line-height: 0;
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
  template: `
    <svg
      [style.width.px]="size"
      [style.height.px]="size"
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true">
      @switch (kind) {
        @case ('student-portal') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="1.5" />
          <path d="M24 11L40 18.5L24 26L8 18.5L24 11Z" fill="#0F5ED7" />
          <path d="M14 22.5V30.5C14 33.5 18.5 36 24 36C29.5 36 34 33.5 34 30.5V22.5L24 27.2L14 22.5Z" fill="#3B82F6" />
          <path d="M37 20V29" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="37" cy="30.5" r="2.2" fill="#FBBF24" />
        }
        @case ('teacher-portal') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#F0FDFA" stroke="#99F6E4" stroke-width="1.5" />
          <rect x="10" y="12" width="28" height="19" rx="3" fill="#0F766E" />
          <rect x="13" y="15" width="22" height="13" rx="1.5" fill="#CCFBF1" />
          <path d="M17 20H27M17 24H23" stroke="#0F766E" stroke-width="2" stroke-linecap="round" />
          <path d="M18 31L14 37M30 31L34 37M24 31V36" stroke="#0F5ED7" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="32" cy="14" r="4" fill="#F59E0B" />
        }
        @case ('school-admin') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" />
          <path d="M24 10L37 17H11L24 10Z" fill="#FBBF24" />
          <rect x="13" y="19" width="22" height="16" rx="2" fill="#FFFFFF" />
          <rect x="16" y="22" width="4" height="5" rx="1" fill="#0F5ED7" />
          <rect x="28" y="22" width="4" height="5" rx="1" fill="#0F5ED7" />
          <rect x="21.5" y="25" width="5" height="10" rx="1" fill="#0B2A5B" />
          <path d="M9 36H39" stroke="#93C5FD" stroke-width="2" stroke-linecap="round" />
        }
        @case ('super-admin') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" />
          <path d="M24 10L35 14.5V23.5C35 30.2 30.2 35.8 24 38C17.8 35.8 13 30.2 13 23.5V14.5L24 10Z" fill="#FFFFFF" />
          <path d="M24 14L31.5 17V23.2C31.5 27.9 28.2 31.8 24 33.4C19.8 31.8 16.5 27.9 16.5 23.2V17L24 14Z" fill="#0F5ED7" />
          <path d="M20.5 23.5L23 26L28 20.5" stroke="#34D399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        }
        @case ('bus-tracking') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" />
          <rect x="11" y="13" width="26" height="20" rx="5" fill="#FBBF24" stroke="#FFFFFF" stroke-width="1.5" />
          <rect x="14.5" y="16.5" width="19" height="8" rx="2" fill="#0B2A5B" />
          <circle cx="16.5" cy="29" r="2" fill="#FFFFFF" />
          <circle cx="31.5" cy="29" r="2" fill="#FFFFFF" />
          <rect x="15" y="33" width="4" height="3.5" rx="1" fill="#0F172A" />
          <rect x="29" y="33" width="4" height="3.5" rx="1" fill="#0F172A" />
          <circle cx="36" cy="12" r="4.5" fill="#10B981" stroke="#FFFFFF" stroke-width="1.5" />
        }
        @case ('elearning') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="1.5" />
          <rect x="10" y="12" width="28" height="19" rx="3.5" fill="#6D28D9" />
          <path d="M21.5 17.5L29 21.5L21.5 25.5V17.5Z" fill="#FFFFFF" />
          <path d="M12 34.5C16 32.5 20.5 32.5 24 34.5C27.5 32.5 32 32.5 36 34.5" stroke="#0F5ED7" stroke-width="2.4" stroke-linecap="round" />
        }
        @case ('attendance') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="1.5" />
          <rect x="11" y="13" width="26" height="24" rx="4" fill="#FFFFFF" stroke="#0F5ED7" stroke-width="2" />
          <path d="M11 19H37" stroke="#0F5ED7" stroke-width="2" />
          <path d="M18 10V15M30 10V15" stroke="#0F5ED7" stroke-width="2.2" stroke-linecap="round" />
          <path d="M19 27.5L22.5 31L29.5 23.5" stroke="#15803D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        }
        @case ('homework') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#FFF7ED" stroke="#FED7AA" stroke-width="1.5" />
          <rect x="13" y="11" width="22" height="26" rx="3.5" fill="#FFFFFF" stroke="#EA580C" stroke-width="2" />
          <path d="M18 19H30M18 24H28M18 29H24" stroke="#FB923C" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="33" cy="31" r="6" fill="#0F5ED7" />
          <path d="M30.8 31.2L32.4 32.8L35.4 29.4" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        }
        @case ('notices') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#FFFBEB" stroke="#FDE68A" stroke-width="1.5" />
          <path d="M14 21H20L31 14V32L20 25H14C12.3 25 11 23.7 11 22V24C11 22.3 12.3 21 14 21Z" fill="#D97706" />
          <path d="M34 19C36 21 36 25 34 27M37 16.5C40.2 19.8 40.2 26.2 37 29.5" stroke="#0F5ED7" stroke-width="2" stroke-linecap="round" />
        }
        @case ('grades') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#ECFDF5" stroke="#BBF7D0" stroke-width="1.5" />
          <rect x="12" y="26" width="5" height="10" rx="1.5" fill="#34D399" />
          <rect x="21.5" y="20" width="5" height="16" rx="1.5" fill="#10B981" />
          <rect x="31" y="14" width="5" height="22" rx="1.5" fill="#0F5ED7" />
          <path d="M13 19L22 14L33 10" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" />
        }
        @case ('nfc') {
          <rect x="2" y="2" width="44" height="44" rx="12" fill="#FAF5FF" stroke="#E9D5FF" stroke-width="1.5" />
          <rect x="11" y="15" width="18" height="18" rx="3.5" fill="#7E22CE" />
          <circle cx="20" cy="24" r="3.5" fill="#FFFFFF" />
          <path d="M32 19C34.5 21.8 34.5 26.2 32 29M35.5 16C39 20.5 39 27.5 35.5 32" stroke="#0F5ED7" stroke-width="2.2" stroke-linecap="round" />
        }
      }
    </svg>
  `,
})
export class FeatureIllustrationComponent {
  @Input({ required: true }) kind!: IllustrationKind;
  @Input() size = 40;
}

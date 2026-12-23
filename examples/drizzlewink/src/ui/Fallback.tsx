import { Button } from './Button'

/** Wink sleeps while the picture cannot start. */
export const Fallback = ({ retry }: { retry: () => void }) => (
  <div class="fallback" role="alert">
    <span class="visually-hidden">The picture did not start. Try again.</span>
    <svg:svg viewBox="0 0 120 124" aria-hidden="true">
      <svg:ellipse
        cx="60"
        cy="115"
        rx="38"
        ry="7"
        fill="#1b1024"
        opacity=".3"
      />
      <svg:path
        d="M47 92V110M73 92V110"
        stroke="#3a2430"
        stroke-width="13"
        stroke-linecap="round"
      />
      <svg:path
        d="M32 40C4 34 6 82 30 76"
        fill="none"
        stroke="#b92c22"
        stroke-width="9"
        stroke-linecap="round"
      />
      <svg:path
        d="M84 78L98 70L105 50"
        fill="none"
        stroke="#e8432e"
        stroke-width="10"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <svg:circle cx="106" cy="46" r="9" fill="#e2a33c" />
      <svg:path d="M33 24H60V98H31Q26 98 26.500 92Z" fill="#f0563c" />
      <svg:path d="M60 24H87L93.500 92Q94 98 89 98H60Z" fill="#cf3d2c" />
      <svg:path d="M27.500 78H92.500L93.300 87H26.700Z" fill="#ffe9c7" />
      <svg:ellipse cx="60" cy="24" rx="29" ry="9" fill="#e2a33c" />
      <svg:ellipse cx="60" cy="24" rx="21" ry="5.500" fill="#5cc6e8" />
      <svg:circle cx="62" cy="54" r="19" fill="#e2a33c" />
      <svg:circle cx="62" cy="54" r="15" fill="#f0563c" />
      <svg:path
        d="M50 56Q62 66 74 56"
        fill="none"
        stroke="#3a2430"
        stroke-width="3.500"
        stroke-linecap="round"
      />
    </svg:svg>
    <Button icon="restart" label="Try again" kind="big" press={retry} primary />
  </div>
)

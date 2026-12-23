// @jsxRuntime classic
// @jsx h
import { h } from '@reatom/jsx'

/** `@keyframes` do not work inside of a rule, so they live here. */
const styles = `
  :where(button) {
    font: inherit;
    color: inherit;
    border: 0;
    background: none;
    padding: 0;
    cursor: pointer;
    touch-action: manipulation;
  }
  @keyframes beat { 50% { transform: scale(1.06); } }
  @keyframes call { 50% { transform: translateY(-5px); box-shadow: 0 0 26px rgba(255, 227, 161, 0.6); } }
  @keyframes intro { 0% { opacity: 0; transform: translateY(10px); } 12%, 78% { opacity: 1; transform: none; } 100% { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translateY(40px); } }
  @keyframes show { from { opacity: 0; } }
`

export const GlobalStyles = () => <style>{styles}</style>

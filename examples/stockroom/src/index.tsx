import './style.css'

import { mount } from '@reatom/jsx'

import { Client } from './Client.tsx'
import { start } from './client.ts'
import { zone } from './model.ts'
import { Overview } from './Overview.tsx'

const people: Record<string, { name: string; zone: string }> = {
  ann: { name: 'Ann, Honolulu', zone: 'Pacific/Honolulu' },
  bob: { name: 'Bob, Auckland', zone: 'Pacific/Auckland' },
}
const key = new URLSearchParams(location.search).get('client') ?? ''
const person = people[key]
const root = document.getElementById('app')!

if (person) {
  zone.set(person.zone)
  mount(root, <Client name={person.name} sync={await start(key)} />)
} else {
  mount(root, <Overview clients={Object.keys(people)} />)
}

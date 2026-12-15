import { test } from 'vitest'

import { runModelSearch } from './testing/modelSearch'
import { title } from './testing/narrowSearch'

test(title, runModelSearch)

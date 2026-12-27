import mongoose from 'mongoose'
import { config } from './config.js'
import { createApp } from './app.js'
import { seed } from './seed.js'
import { nlp } from './nlp/index.js'

// The NLP service reads the skills repository from MongoDB when it starts,
// possibly before the API has seeded it: ask it to reload until it answers.
async function syncReferential(attempt = 1) {
  if (!config.nlpUrl) return
  try {
    await nlp.reloadSkills()
    console.log('[nlp] référentiel de compétences synchronisé')
  } catch {
    if (attempt === 1) console.warn(`[nlp] service injoignable à ${config.nlpUrl}, nouvelle tentative toutes les 5 s`)
    if (attempt < 60) setTimeout(() => syncReferential(attempt + 1), 5000).unref()
  }
}

export async function start(mongoUrl = config.mongoUrl) {
  await mongoose.connect(mongoUrl)
  await seed()
  const server = createApp().listen(config.port, () => {
    console.log(`API sur http://localhost:${config.port}/api (moteur NLP : ${config.nlpUrl || 'intégré, lexical'})`)
  })
  syncReferential()
  const stop = async () => {
    server.close()
    await mongoose.disconnect()
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  return server
}

if (import.meta.url === `file://${process.argv[1]}`) {
  start().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}

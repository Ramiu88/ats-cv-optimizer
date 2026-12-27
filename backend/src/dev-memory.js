// Development without a local MongoDB: starts an in-memory server (data is
// lost when the process stops). Use `npm run dev` with MONGO_URL otherwise.
import { MongoMemoryServer } from 'mongodb-memory-server'
import { start } from './server.js'

const mongo = await MongoMemoryServer.create()
console.log('MongoDB en mémoire (données perdues à l’arrêt).')
await start(mongo.getUri('ats-cv-optimizer'))

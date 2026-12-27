// Initial data, inserted only into an empty database.
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { Offer, Skill, User } from './models/index.js'
import { seedCatalog, seedSkills } from './seed-data.js'

export async function seed() {
  if (!(await Skill.estimatedDocumentCount()))
    await Skill.insertMany(seedSkills.map(({ id, ...s }) => ({ _id: id, ...s })))
  if (!(await Offer.exists({ inCatalog: true })))
    await Offer.insertMany(seedCatalog.map(({ id: _id, ...o }) => o))
  if (!(await User.exists({ role: 'admin' }))) {
    if (!config.adminEmail || !config.adminPassword) {
      console.warn('Aucun administrateur : définissez ADMIN_EMAIL et ADMIN_PASSWORD pour en créer un.')
      return
    }
    await User.create({
      name: 'Administrateur', email: config.adminEmail, role: 'admin',
      passwordHash: await bcrypt.hash(config.adminPassword, 10),
    })
    console.log(`Administrateur créé : ${config.adminEmail}`)
  }
}

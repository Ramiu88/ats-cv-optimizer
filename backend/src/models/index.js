// MongoDB models (data model of figure 2.10 of the report).
import mongoose from 'mongoose'
import { toJsonPlugin } from './plugins.js'

mongoose.plugin(toJsonPlugin)
const { Schema, model } = mongoose
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true, index: true })

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['candidate', 'admin'], default: 'candidate' },
  },
  { timestamps: true },
)

// The skills repository is keyed by a readable id ("javascript", "springboot"),
// which requirements and indexes reference.
const skillSchema = new Schema(
  {
    _id: { type: String },
    label: { type: String, required: true, trim: true },
    category: { type: String, default: 'Autre' },
    variantsFr: { type: [String], default: [] },
    variantsEn: { type: [String], default: [] },
  },
  { timestamps: true },
)

// An offer belongs to a target job (owner set) or to the recommendation
// catalog (inCatalog). `index` holds what the NLP engine computed once.
const offerSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    title: { type: String, default: 'Offre sans titre', trim: true },
    company: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    text: { type: String, required: true },
    inCatalog: { type: Boolean, default: false, index: true },
    index: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
)

const targetJobSchema = new Schema(
  {
    user: ref('User'),
    title: { type: String, required: true, trim: true },
    offers: [{ type: Schema.Types.ObjectId, ref: 'Offer' }],
  },
  { timestamps: true },
)

const cvSchema = new Schema(
  {
    user: ref('User'),
    title: { type: String, default: 'Mon CV', trim: true },
    template: { type: String, default: 'classic' },
    content: { type: Schema.Types.Mixed, required: true },
    // Imported CVs keep the index of the original file (word positions, real
    // extracted text) for the readability analysis until the content is edited.
    source: {
      kind: { type: String, enum: ['editor', 'import'], default: 'editor' },
      filename: String,
      pristine: { type: Boolean, default: false },
    },
    index: { type: Schema.Types.Mixed, default: null },
    lastMatchingScore: { type: Number, default: null },
    lastReadabilityScore: { type: Number, default: null },
  },
  { timestamps: true, minimize: false },
)

// Matching analyses keep the three scores with α and θ; readability analyses
// keep the score and every criterion. Both keep their recommendations.
const analysisSchema = new Schema(
  {
    user: ref('User'),
    cv: ref('Cv'),
    type: { type: String, enum: ['matching', 'readability'], required: true },
    targetJob: { type: Schema.Types.ObjectId, ref: 'TargetJob' },
    jobTitle: String,
    scores: { coverage: Number, semantic: Number, hybrid: Number },
    score: Number,
    criteria: [{ _id: false, id: String, score: Number }],
    params: { type: Schema.Types.Mixed, default: {} },
    recommendations: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

export const User = model('User', userSchema)
export const Skill = model('Skill', skillSchema)
export const Offer = model('Offer', offerSchema)
export const TargetJob = model('TargetJob', targetJobSchema)
export const Cv = model('Cv', cvSchema)
export const Analysis = model('Analysis', analysisSchema)

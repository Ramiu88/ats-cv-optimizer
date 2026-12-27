// JSON shape shared by every model: `id` instead of `_id`, no `__v`, no
// stored index (text, segments, embeddings), which never leaves the API.
export function toJsonPlugin(schema) {
  schema.set('toJSON', {
    virtuals: false,
    versionKey: false,
    transform(_doc, ret) {
      ret.id = String(ret._id)
      delete ret._id
      delete ret.index
      delete ret.passwordHash
      return ret
    },
  })
}

import mongoose from 'mongoose'
import multer from 'multer'
import { HttpError } from '../lib/errors.js'

export function notFound(req) {
  throw new HttpError(404, `Route inconnue : ${req.method} ${req.path}`)
}

// Every error leaves as { message }, the shape the front end displays.
export function errorHandler(err, _req, res, _next) {
  let status = err.status || err.statusCode || 500
  let message = err.message
  if (err instanceof mongoose.Error.ValidationError) {
    status = 400
    message = 'Données invalides : ' + Object.values(err.errors).map((e) => e.path).join(', ')
  } else if (err instanceof mongoose.Error.CastError) {
    status = 404
    message = 'Ressource introuvable.'
  } else if (err instanceof multer.MulterError) {
    status = 400
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Fichier trop volumineux (5 Mo maximum).' : 'Fichier invalide.'
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Corps de requête JSON invalide.'
  } else if (!(err instanceof HttpError) && status >= 500) {
    console.error(err)
    message = 'Erreur interne du serveur.'
  }
  res.status(status).json({ message })
}

import { handleAcademicRequest } from '../../_lib/academic.js'

export function onRequest(context) {
  return handleAcademicRequest(context)
}

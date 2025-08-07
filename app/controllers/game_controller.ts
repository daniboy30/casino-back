import type { HttpContext } from '@adonisjs/core/http'
import { GameService } from '#services/game_service'
import {
  startGameValidator,
  hitValidator,
  standValidator,
  continueRoundValidator,
} from '#validators/game'
import { ResponseHelper } from '#utils/response_helper'

export default class GameController {
  private service = new GameService()

  async start({ request, response }: HttpContext) {
    try {
      console.log('creando partida desde controller start')
      const payload = await request.validateUsing(startGameValidator)
      const sala = await this.service.roomRepo.findRoomById(payload.roomId)
      if (!sala) throw new Error('sala no encontrada')
      if (sala.status === 'in_game') {
        return ResponseHelper.error(response, 'La sala está en juego.', 400)
      }
      const salaplayers = await this.service.roomRepo.getPlayersInRoom(sala.id)
      if (salaplayers.length < 4) {
        return ResponseHelper.error(
          response, 'Se requieren al menos 4 jugadores para iniciar.',400
        )
      }
      const game = await this.service.createGame(payload.roomId)
      await this.service.startRound(game.id)
      return ResponseHelper.success(response, 'Partida iniciada', { gameId: game.id })
    } catch (error) {
      return ResponseHelper.error(response, 'No se pudo iniciar la partida', 400, error)
    }
  }

  async hit({ request, response, user }: HttpContext) {
    try {
      const payload = await request.validateUsing(hitValidator)
      await this.service.hit(payload.gameId, user!.id)
      return ResponseHelper.success(response, 'Carta pedida')
    } catch (error) {
      const message = error?.message || 'No dr pudo pedir la carta'
      return ResponseHelper.error(response, message, 400, error)
    }
  }

  async stand({ request, response, user }: HttpContext) {
    try {
      const payload = await request.validateUsing(standValidator)
      await this.service.stand(payload.gameId, user!.id)
      return ResponseHelper.success(response, 'Te plantaste')
    } catch (error) {
      return ResponseHelper.error(response, 'No se pudo plantar', 400, error)
    }
  }

async current({ request, response, user }: HttpContext) {
  try {
    const validatedQuery = await request.validateUsing(hitValidator, { data: request.qs() })
    const currentRound = await this.service.getCurrent(validatedQuery.gameId, user!.id)
    return ResponseHelper.success(response, 'Estado actual', currentRound)
  } catch (error) {
    console.error('[DEBUG getCurrent ERROR]', error)
    return ResponseHelper.error(response, 'Error al obtener el estado', 400, error)
  }
}


  async continueRound({ request, response, user }: HttpContext) {
    try {
    const validatedData = await request.validateUsing(continueRoundValidator)
    const updatedRound = await this.service.continueRound(
      validatedData.gameId,
      user!.id,
      !!validatedData.decision
    )
    return ResponseHelper.success(response, 'Decisión registrada', updatedRound)
  } catch (error) {
    return ResponseHelper.error(response, 'Error al continuar ronda', 400, error)
  }
  }

  async cancel({ request, response }: HttpContext) {
    try {
      const payload = await request.validateUsing(hitValidator)
      await this.service.cancelGame(payload.gameId)
      return ResponseHelper.success(response, 'Juego cancelado')
    } catch (error) {
      return ResponseHelper.error(response, 'Error al cancelar juego', 400, error)
    }
  }
}

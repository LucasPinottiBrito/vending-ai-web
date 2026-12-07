const DispenseCommandDAO = require("./DispenseCommandDAO");
const LogService = require("../audit/LogService");
const MqttService = require("../machines/MqttService");
const ApiError = require("../../shared/utils/ApiError");
const { normalizeDispenseCommand } = require("./DispenseCommandModel");

class DispenseCommandService {
  constructor(
    dispenseCommandDAO = new DispenseCommandDAO(),
    mqttService = new MqttService(),
    logService = new LogService(),
  ) {
    this.dispenseCommandDAO = dispenseCommandDAO;
    this.mqttService = mqttService;
    this.logService = logService;
  }

  

  async getById(id) {
    const command = normalizeDispenseCommand(await this.dispenseCommandDAO.findById(id));
    if (!command) {
      throw new ApiError(404, "Dispense command not found", "DISPENSE_COMMAND_NOT_FOUND");
    }

    return command;
  }

  async list(filters = {}) {
    return (await this.dispenseCommandDAO.findAll(filters)).map(normalizeDispenseCommand);
  }

  async update(id, data, context = {}) {
    const before = await this.getById(id);
    const after = normalizeDispenseCommand(await this.dispenseCommandDAO.update(id, data));
    await this.logService.recordCrud("UPDATE", {
      context,
      table: "dispense_commands",
      recordId: after.id,
      before,
      after,
    });
    return after;
  }

  

  canPublish() {
    return this.mqttService.isConnected();
  }

  async publishPendingCommand(commandOrId, context = {}) {
    const command =
      typeof commandOrId === "object"
        ? normalizeDispenseCommand(commandOrId)
        : await this.getById(commandOrId);

    if (!command) {
      throw new ApiError(404, "Dispense command not found", "DISPENSE_COMMAND_NOT_FOUND");
    }

    if (command.status !== "PENDING") {
      return command;
    }

    let publishResult;
    try {
      publishResult = await this.mqttService.publishDispenseCommand(command);
    } catch (error) {
      await this.logMqttPublishFailure(command, context, error.message, error.code);
      return command;
    }

    if (publishResult?.skipped) {
      await this.logMqttPublishFailure(
        command,
        context,
        publishResult.reason || "MQTT publish skipped",
        "MQTT_PUBLISH_SKIPPED",
      );
      return command;
    }

    const after = normalizeDispenseCommand(
      await this.dispenseCommandDAO.markPublished(command.id, new Date()),
    );

    await this.logService.recordCrud("UPDATE", {
      context,
      table: "dispense_commands",
      recordId: after.id,
      before: command,
      after,
      details: { published_to_mqtt: true },
    });

    return after;
  }

  async logMqttPublishFailure(command, context = {}, reason, code = "MQTT_PUBLISH_FAILED") {
    await this.logService.recordCrud("ERROR", {
      context,
      table: "dispense_commands",
      recordId: command.id,
      before: command,
      after: command,
      details: {
        published_to_mqtt: false,
        reason,
        code,
      },
    });
  }

  
}

module.exports = DispenseCommandService;

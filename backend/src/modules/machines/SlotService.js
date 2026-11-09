const MachineDAO = require("./MachineDAO");
const SlotDAO = require("./SlotDAO");
const LogService = require("../audit/LogService");
const ApiError = require("../../shared/utils/ApiError");
const { normalizeSlot } = require("./SlotModel");

class SlotService {
  constructor(
    slotDAO = new SlotDAO(),
    machineDAO = new MachineDAO(),
    logService = new LogService(),
  ) {
    this.slotDAO = slotDAO;
    this.machineDAO = machineDAO;
    this.logService = logService;
  }

  async create(data, context = {}) {
    const machine = await this.machineDAO.findById(data.machine_id);
    if (!machine) {
      throw new ApiError(404, "Machine not found", "MACHINE_NOT_FOUND");
    }

    const slot = normalizeSlot(
      await this.slotDAO.create({
        ...data,
        is_enabled: data.is_enabled === undefined ? 1 : Number(Boolean(data.is_enabled)),
      }),
    );

    await this.logService.recordCrud("CREATE", { table: "slots",
      context,
      recordId: slot.id,
      after: slot,
    });

    return slot;
  }

  async getById(id) {
    const slot = normalizeSlot(await this.slotDAO.findById(id));
    if (!slot) {
      throw new ApiError(404, "Slot not found", "SLOT_NOT_FOUND");
    }

    return slot;
  }

  async list(filters = {}) {
    if (filters.machine_id) {
      const machine = await this.machineDAO.findById(filters.machine_id);
      if (!machine) {
        throw new ApiError(404, "Machine not found", "MACHINE_NOT_FOUND");
      }
    }

    return (await this.slotDAO.findAll(filters)).map(normalizeSlot);
  }

  async update(id, data, context = {}) {
    const before = normalizeSlot(await this.slotDAO.findById(id));
    if (!before) {
      throw new ApiError(404, "Slot not found", "SLOT_NOT_FOUND");
    }

    const updateData = { ...data };
    if (data.is_enabled !== undefined) {
      updateData.is_enabled = Number(Boolean(data.is_enabled));
    }

    const after = normalizeSlot(await this.slotDAO.update(id, updateData));
    await this.logService.recordCrud("UPDATE", { table: "slots",
      context,
      recordId: after.id,
      before,
      after,
      details: { changed_fields: Object.keys(data) },
    });

    return after;
  }

  async delete(id, context = {}) {
    const before = normalizeSlot(await this.slotDAO.findById(id));
    if (!before) {
      throw new ApiError(404, "Slot not found", "SLOT_NOT_FOUND");
    }

    const after = normalizeSlot(await this.slotDAO.delete(id));
    await this.logService.recordCrud("DELETE", { table: "slots",
      context,
      recordId: after.id,
      before,
      after,
    });

    return after;
  }

  
}

module.exports = SlotService;

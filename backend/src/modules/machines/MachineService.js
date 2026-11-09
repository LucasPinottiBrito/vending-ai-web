const MachineDAO = require("./MachineDAO");
const SlotDAO = require("./SlotDAO");
const InventoryDAO = require("./InventoryDAO");
const LogService = require("../audit/LogService");
const ApiError = require("../../shared/utils/ApiError");
const { normalizeMachine } = require("./MachineModel");
const { normalizeSlot } = require("./SlotModel");
const { normalizeInventory } = require("./InventoryModel");
const { isSupportedPhysicalSlot } = require("../../shared/utils/esp32Command");

class MachineService {
  constructor(
    machineDAO = new MachineDAO(),
    slotDAO = new SlotDAO(),
    inventoryDAO = new InventoryDAO(),
    logService = new LogService(),
  ) {
    this.machineDAO = machineDAO;
    this.slotDAO = slotDAO;
    this.inventoryDAO = inventoryDAO;
    this.logService = logService;
  }

  async create(data, context = {}) {
    const existing = await this.machineDAO.findBySlug(data.slug);
    if (existing) {
      throw new ApiError(409, "Machine slug already exists", "MACHINE_SLUG_ALREADY_EXISTS");
    }

    const slotsData = data.slots || [];
    const machineData = {
      ...data,
      is_active: data.is_active === undefined ? 1 : Number(Boolean(data.is_active)),
    };
    delete machineData.slots;

    const machine = normalizeMachine(await this.machineDAO.createWithSlots(machineData, slotsData));
    const slots = (await this.slotDAO.findByMachineId(machine.id)).map(normalizeSlot);
    const machineWithSlots = { ...machine, slots };

    await this.logService.recordCrud("CREATE", {
      context,
      table: "machines",
      recordId: machine.id,
      after: machineWithSlots,
    });

    for (const slot of slots) {
      await this.logService.recordCrud("CREATE", {
        context,
        table: "slots",
        recordId: slot.id,
        after: slot,
        details: { created_with_machine: true },
      });
    }

    return machineWithSlots;
  }

  async getById(id) {
    const machine = normalizeMachine(await this.machineDAO.findById(id));
    if (!machine) {
      throw new ApiError(404, "Machine not found", "MACHINE_NOT_FOUND");
    }

    return machine;
  }

  async getBySlug(slug) {
    const machine = normalizeMachine(await this.machineDAO.findBySlug(slug));
    if (!machine) {
      throw new ApiError(404, "Machine not found", "MACHINE_NOT_FOUND");
    }

    return machine;
  }

  async getCatalogBySlug(slug) {
    const machine = await this.getBySlug(slug);
    const items = (await this.inventoryDAO.findCatalogByMachineId(machine.id))
      .map(normalizeInventory)
      .filter(isSupportedPhysicalSlot);

    return {
      machine,
      items,
    };
  }

  async list(filters = {}) {
    return (await this.machineDAO.findAll(filters)).map(normalizeMachine);
  }

  async update(id, data, context = {}) {
    const before = normalizeMachine(await this.machineDAO.findById(id));
    if (!before) {
      throw new ApiError(404, "Machine not found", "MACHINE_NOT_FOUND");
    }

    if (data.slug && data.slug !== before.slug) {
      const existing = await this.machineDAO.findBySlug(data.slug);
      if (existing && Number(existing.id) !== Number(id)) {
        throw new ApiError(409, "Machine slug already exists", "MACHINE_SLUG_ALREADY_EXISTS");
      }
    }

    const updateData = { ...data };
    if (data.is_active !== undefined) {
      updateData.is_active = Number(Boolean(data.is_active));
    }

    const after = normalizeMachine(await this.machineDAO.update(id, updateData));
    await this.logService.recordCrud("UPDATE", {
      context,
      table: "machines",
      recordId: after.id,
      before,
      after,
      details: { changed_fields: Object.keys(data) },
    });

    return after;
  }

  async delete(id, context = {}) {
    const before = normalizeMachine(await this.machineDAO.findById(id));
    if (!before) {
      throw new ApiError(404, "Machine not found", "MACHINE_NOT_FOUND");
    }

    const after = normalizeMachine(await this.machineDAO.delete(id));
    await this.logService.recordCrud("DELETE", {
      context,
      table: "machines",
      recordId: after.id,
      before,
      after,
    });

    return after;
  }

  
}

module.exports = MachineService;

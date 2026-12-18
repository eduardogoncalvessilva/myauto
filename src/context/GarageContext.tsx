"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { createDefaultItemsForVehicle } from "@/data/vehicle-templates";
import {
  createFuelLogRemote,
  createGasStationRemote,
  createItemRemote,
  createLogRemote,
  createSavedContactRemote,
  createSavedPartRemote,
  createVehicleRemote,
  deleteFuelLogRemote,
  deleteGasStationRemote,
  deleteItemRemote,
  deleteSavedContactRemote,
  deleteSavedPartRemote,
  deleteVehicleRemote,
  loadDemoMultiGarage,
  loadPersonalMultiGarage,
  resetDemoMultiGarage,
  saveDemoMultiGarage,
  updateGasStationRemote,
  updateItemRemote,
  updateVehicleRemindersRemote,
  updateVehicleRemote,
} from "@/lib/garage-repository";
import {
  calculateVehicleHealthScore,
  evaluateAllItems,
  formatKm,
  getTodayIso,
} from "@/lib/maintenance-engine";
import { deleteCustomModelBlob } from "@/lib/model-storage";
import { buildNotifications } from "@/lib/notifications-engine";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  AppNotification,
  CustomReminder,
  EvaluatedMaintenanceItem,
  FuelLog,
  GarageData,
  GasStation,
  InsuranceReminderConfig,
  MaintenanceItem,
  MaintenanceLog,
  MultiGarageState,
  SavedContact,
  SavedPart,
  Vehicle,
  VehicleHealthScore,
  VehicleType,
} from "@/types/maintenance";

const READ_NOTIFICATIONS_KEY = "mycar_read_notifications_v1";

interface ServicePayload {
  service_date: string;
  service_km: number;
  cost: number | null;
  location: string;
  notes: string;
}

export interface NewVehicleInput {
  vehicle_type: VehicleType;
  name: string;
  brand: string;
  model: string;
  trim: string;
  year: number;
  engine: string;
  transmission: string;
  color: string;
  plate: string;
  current_km: number;
  oil_spec: string;
  tire_pressure_front: string;
  tire_pressure_rear: string;
  paint_hex: string | null;
  model_url: string | null;
  notes: string;
}

export interface VehicleSummaryItem {
  vehicle: Vehicle;
  counts: { ok: number; warning: number; overdue: number };
  itemsCount: number;
  logsCount: number;
  totalCost: number;
}

interface GarageContextValue {
  garage: GarageData | null;
  garages: GarageData[];
  activeVehicleId: string | null;
  vehiclesSummary: VehicleSummaryItem[];
  todayIso: string;
  mode: "demo" | "personal";
  userEmail: string | null;
  loadingPersonal: boolean;
  evaluatedItems: EvaluatedMaintenanceItem[];
  counts: { ok: number; warning: number; overdue: number; toVerify: number };
  healthScore: VehicleHealthScore;
  // Multi-vehicle actions
  selectVehicle: (vehicleId: string) => void;
  createVehicle: (input: NewVehicleInput) => Promise<string | null>;
  deleteVehicle: (vehicleId: string) => Promise<void>;
  // Notifications
  notifications: AppNotification[];
  readNotificationIds: string[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  insuranceReminder: InsuranceReminderConfig;
  updateInsuranceReminder: (config: InsuranceReminderConfig) => void;
  customReminders: CustomReminder[];
  addCustomReminder: (reminder: Omit<CustomReminder, "id">) => void;
  deleteCustomReminder: (id: string) => void;
  // Fuel, Gas Stations, Parts & Contacts
  fuelLogs: FuelLog[];
  addFuelLog: (log: Omit<FuelLog, "id" | "vehicle_id">) => Promise<void>;
  deleteFuelLog: (id: string) => void;
  gasStations: GasStation[];
  addGasStation: (
    station: Omit<GasStation, "id" | "created_at">
  ) => Promise<GasStation | null>;
  updateGasStation: (station: GasStation) => Promise<void>;
  deleteGasStation: (id: string) => Promise<void>;
  preselectedStationId: string | null;
  openFuelModalWithStation: (stationId?: string | null) => void;
  savedParts: SavedPart[];
  addSavedPart: (part: Omit<SavedPart, "id">) => void;
  deleteSavedPart: (id: string) => void;
  savedContacts: SavedContact[];
  addSavedContact: (contact: Omit<SavedContact, "id">) => void;
  deleteSavedContact: (id: string) => void;
  fuelModalOpen: boolean;
  setFuelModalOpen: (open: boolean) => void;
  // Active vehicle actions
  updateKm: (newKm: number) => Promise<{ ok: boolean; error?: string }>;
  registerService: (
    target: EvaluatedMaintenanceItem,
    payload: ServicePayload
  ) => Promise<void>;
  saveItem: (item: MaintenanceItem, isNew: boolean) => Promise<void>;
  toggleItemVerification: (
    item: MaintenanceItem,
    needsVerification: boolean
  ) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;
  saveVehicle: (updated: Vehicle) => Promise<void>;
  authenticate: (userId: string, email: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetDemo: () => void;
  // Shared modals
  serviceTarget: EvaluatedMaintenanceItem | null;
  openServiceModal: (item: EvaluatedMaintenanceItem | null) => void;
  itemModalTarget: { open: boolean; item: MaintenanceItem | null };
  openItemModal: (item: MaintenanceItem | null) => void;
  closeItemModal: () => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
}

const DEFAULT_INSURANCE: InsuranceReminderConfig = {
  enabled: true,
  due_day: 15,
  warning_days_before: 5,
  installment_value: 245,
  insurer_name: "Seguro Auto",
};

const GarageContext = createContext<GarageContextValue | null>(null);

export function GarageProvider({ children }: { children: React.ReactNode }) {
  const [multiState, setMultiState] = useState<MultiGarageState | null>(null);
  const [todayIso, setTodayIso] = useState<string>("2026-01-01");
  const [mode, setMode] = useState<"demo" | "personal">("demo");
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loadingPersonal, setLoadingPersonal] = useState(false);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  const [serviceTarget, setServiceTarget] =
    useState<EvaluatedMaintenanceItem | null>(null);
  const [itemModalTarget, setItemModalTarget] = useState<{
    open: boolean;
    item: MaintenanceItem | null;
  }>({ open: false, item: null });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [preselectedStationId, setPreselectedStationId] = useState<
    string | null
  >(null);

  useEffect(() => {
    let active = true;

    const loadPersonalWithRetry = async (uid: string) => {
      const supabase = getSupabaseClient();
      try {
        return await loadPersonalMultiGarage(uid);
      } catch (firstErr) {
        // On mobile/PWA wakeup, the access token may have just expired.
        // Force a refresh via refresh token and retry once before failing.
        if (supabase) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          if (refreshed.session?.user) {
            return await loadPersonalMultiGarage(refreshed.session.user.id);
          }
        }
        throw firstErr;
      }
    };

    const init = async () => {
      const currentToday = getTodayIso();

      try {
        const rawReads = window.localStorage.getItem(READ_NOTIFICATIONS_KEY);
        if (rawReads && active) {
          setReadNotificationIds(JSON.parse(rawReads) as string[]);
        }
      } catch {
        // ignore
      }

      const supabase = getSupabaseClient();
      if (supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user && active) {
          setLoadingPersonal(true);
          try {
            const personal = await loadPersonalWithRetry(session.user.id);
            if (!active) return;
            setTodayIso(currentToday);
            setMultiState(personal);
            setMode("personal");
            setUserId(session.user.id);
            setUserEmail(session.user.email ?? null);
            return;
          } catch {
            // Keep session info if refresh is temporarily offline, only fall back to demo if no state
          } finally {
            if (active) setLoadingPersonal(false);
          }
        }
      }

      if (!active) return;
      const demo = loadDemoMultiGarage();
      setTodayIso(currentToday);
      setMultiState(demo);
    };

    init();

    const supabase = getSupabaseClient();
    const authSub = supabase?.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "TOKEN_REFRESHED" && session?.user) {
        setUserId(session.user.id);
        setUserEmail(session.user.email ?? null);
        setMode("personal");
      } else if (event === "SIGNED_OUT") {
        const demo = loadDemoMultiGarage();
        setMultiState(demo);
        setMode("demo");
        setUserId(null);
        setUserEmail(null);
      }
    });

    return () => {
      active = false;
      authSub?.data.subscription.unsubscribe();
    };
  }, []);

  const garages = useMemo(() => multiState?.garages ?? [], [multiState]);
  const activeVehicleId = multiState?.activeVehicleId ?? null;

  const garage = useMemo(() => {
    if (!multiState || multiState.garages.length === 0) return null;
    return (
      multiState.garages.find(
        (g) => g.vehicle.id === multiState.activeVehicleId
      ) ?? multiState.garages[0]
    );
  }, [multiState]);

  const vehiclesSummary = useMemo<VehicleSummaryItem[]>(() => {
    return garages.map((g) => {
      const ev = evaluateAllItems(
        g.items,
        g.vehicle.current_km,
        todayIso,
        g.vehicle.usage_profile ?? "normal"
      );
      let ok = 0;
      let warning = 0;
      let overdue = 0;
      for (const item of ev) {
        if (item.status === "overdue") overdue++;
        else if (item.status === "warning") warning++;
        else if (item.status === "ok") ok++;
      }
      const totalCost = g.logs.reduce((acc, l) => acc + (l.cost ?? 0), 0);
      return {
        vehicle: g.vehicle,
        counts: { ok, warning, overdue },
        itemsCount: g.items.length,
        logsCount: g.logs.length,
        totalCost,
      };
    });
  }, [garages, todayIso]);

  const evaluatedItems = useMemo(
    () =>
      garage
        ? evaluateAllItems(
            garage.items,
            garage.vehicle.current_km,
            todayIso,
            garage.vehicle.usage_profile ?? "normal"
          )
        : [],
    [garage, todayIso]
  );

  const healthScore = useMemo(
    () => calculateVehicleHealthScore(evaluatedItems),
    [evaluatedItems]
  );

  const counts = useMemo(
    () => ({
      ok: healthScore.okCount,
      warning: healthScore.warningCount,
      overdue: healthScore.overdueCount,
      toVerify: healthScore.toVerifyCount,
    }),
    [healthScore]
  );

  const insuranceReminder = useMemo(
    () => garage?.insurance_reminder ?? DEFAULT_INSURANCE,
    [garage]
  );

  const customReminders = useMemo(
    () => garage?.custom_reminders ?? [],
    [garage]
  );

  const fuelLogs = useMemo(() => garage?.fuel_logs ?? [], [garage]);
  const gasStations = useMemo(
    () => multiState?.gas_stations ?? [],
    [multiState]
  );
  const savedParts = useMemo(() => garage?.saved_parts ?? [], [garage]);
  const savedContacts = useMemo(() => garage?.saved_contacts ?? [], [garage]);

  const notifications = useMemo(
    () =>
      garage
        ? buildNotifications(
            evaluatedItems,
            insuranceReminder,
            customReminders,
            todayIso,
            `${garage.vehicle.brand} ${garage.vehicle.model}`
          )
        : [],
    [garage, evaluatedItems, insuranceReminder, customReminders, todayIso]
  );

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds]
  );

  const updateMultiState = useCallback(
    (updater: (prev: MultiGarageState) => MultiGarageState) => {
      setMultiState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (mode === "demo") {
          saveDemoMultiGarage(next);
        }
        return next;
      });
    },
    [mode]
  );

  const updateActiveGarage = useCallback(
    (updater: (prev: GarageData) => GarageData) => {
      updateMultiState((prev) => ({
        ...prev,
        garages: prev.garages.map((g) =>
          g.vehicle.id === prev.activeVehicleId ? updater(g) : g
        ),
      }));
    },
    [updateMultiState]
  );

  const persistReadIds = useCallback((ids: string[]) => {
    setReadNotificationIds(ids);
    try {
      window.localStorage.setItem(READ_NOTIFICATIONS_KEY, JSON.stringify(ids));
    } catch {
      // ignore
    }
  }, []);

  const markNotificationRead = useCallback(
    (id: string) => {
      if (readNotificationIds.includes(id)) return;
      persistReadIds([...readNotificationIds, id]);
    },
    [readNotificationIds, persistReadIds]
  );

  const markAllNotificationsRead = useCallback(() => {
    const allIds = Array.from(
      new Set([...readNotificationIds, ...notifications.map((n) => n.id)])
    );
    persistReadIds(allIds);
    toast.success("Notificações atualizadas", {
      description: "Todos os avisos foram marcados como lidos.",
    });
  }, [readNotificationIds, notifications, persistReadIds]);

  const selectVehicle = useCallback(
    (vehicleId: string) => {
      if (!multiState) return;
      const target = multiState.garages.find((g) => g.vehicle.id === vehicleId);
      if (!target) return;
      updateMultiState((prev) => ({ ...prev, activeVehicleId: vehicleId }));
      toast.info(`${target.vehicle.brand} ${target.vehicle.model}`, {
        description: "Veículo selecionado na garagem.",
      });
    },
    [multiState, updateMultiState]
  );

  const createVehicle = useCallback(
    async (input: NewVehicleInput): Promise<string | null> => {
      if (!multiState) return null;

      if (mode === "personal" && userId) {
        const tempItems = createDefaultItemsForVehicle(
          "temp",
          input.vehicle_type,
          input.current_km
        ).map((it) => ({
          name: it.name,
          category: it.category,
          region_hotspot: it.region_hotspot,
          description: it.description,
          interval_km: it.interval_km,
          interval_months: it.interval_months,
          last_service_km: it.last_service_km,
          last_service_date: it.last_service_date,
          warning_km_threshold: it.warning_km_threshold,
          warning_days_threshold: it.warning_days_threshold,
        }));

        const created = await createVehicleRemote(
          userId,
          {
            vehicle_type: input.vehicle_type,
            name: input.name,
            brand: input.brand,
            model: input.model,
            trim: input.trim,
            year: input.year,
            engine: input.engine,
            transmission: input.transmission,
            color: input.color,
            paint_hex: input.paint_hex,
            model_url: input.model_url,
            plate: input.plate,
            current_km: input.current_km,
            oil_spec: input.oil_spec,
            tire_pressure_front: input.tire_pressure_front,
            tire_pressure_rear: input.tire_pressure_rear,
            notes: input.notes,
          },
          tempItems
        );

        updateMultiState((prev) => ({
          activeVehicleId: created.vehicle.id,
          garages: [created, ...prev.garages],
        }));

        toast.success("Veículo adicionado à garagem", {
          description: `${created.vehicle.brand} ${created.vehicle.model} com ${created.items.length} itens de manutenção.`,
        });
        return created.vehicle.id;
      }

      // Demo Mode creation
      const newId = `veh-${Date.now()}`;
      const newVehicle: Vehicle = {
        id: newId,
        owner_id: "demo-user",
        vehicle_type: input.vehicle_type,
        name: input.name || `${input.brand} ${input.model}`,
        brand: input.brand,
        model: input.model,
        trim: input.trim,
        year: input.year,
        engine: input.engine,
        transmission: input.transmission,
        color: input.color,
        paint_hex: input.paint_hex,
        model_url: input.model_url,
        plate: input.plate,
        current_km: input.current_km,
        oil_spec: input.oil_spec,
        tire_pressure_front: input.tire_pressure_front,
        tire_pressure_rear: input.tire_pressure_rear,
        notes: input.notes,
        updated_at: new Date().toISOString(),
      };

      const defaultItems = createDefaultItemsForVehicle(
        newId,
        input.vehicle_type,
        input.current_km
      );

      const newGarage: GarageData = {
        vehicle: newVehicle,
        items: defaultItems,
        logs: [],
        insurance_reminder: {
          enabled: false,
          due_day: 15,
          warning_days_before: 5,
          installment_value: null,
          insurer_name: "Seguro",
        },
        custom_reminders: [],
      };

      updateMultiState((prev) => ({
        activeVehicleId: newId,
        garages: [newGarage, ...prev.garages],
      }));

      toast.success("Veículo adicionado à garagem", {
        description: `${newVehicle.brand} ${newVehicle.model} com ${defaultItems.length} itens pré-configurados.`,
      });
      return newId;
    },
    [multiState, mode, userId, updateMultiState]
  );

  const deleteVehicle = useCallback(
    async (vehicleId: string) => {
      if (!multiState || multiState.garages.length <= 1) {
        toast.error("Não é possível remover o único veículo da garagem.");
        return;
      }

      const target = multiState.garages.find((g) => g.vehicle.id === vehicleId);
      if (mode === "personal") {
        await deleteVehicleRemote(vehicleId);
      }
      if (target?.vehicle.model_url) {
        await deleteCustomModelBlob(target.vehicle.model_url);
      }

      updateMultiState((prev) => {
        const remaining = prev.garages.filter(
          (g) => g.vehicle.id !== vehicleId
        );
        const nextActive =
          prev.activeVehicleId === vehicleId
            ? remaining[0].vehicle.id
            : prev.activeVehicleId;
        return {
          activeVehicleId: nextActive,
          garages: remaining,
        };
      });

      toast("Veículo removido da garagem");
    },
    [multiState, mode, updateMultiState]
  );

  const updateInsuranceReminder = useCallback(
    (config: InsuranceReminderConfig) => {
      if (!garage) return;
      updateActiveGarage((prev) => ({ ...prev, insurance_reminder: config }));
      if (mode === "personal") {
        void updateVehicleRemindersRemote(garage.vehicle.id, {
          insurance_reminder: config,
        }).catch(() => {
          toast.error("Erro ao sincronizar lembrete do seguro com o Supabase");
        });
      }
      const filteredReads = readNotificationIds.filter(
        (id) => !id.startsWith("insurance-")
      );
      persistReadIds(filteredReads);
      toast.success("Lembrete do seguro salvo", {
        description: config.enabled
          ? `Aviso todo dia ${config.due_day} (${config.warning_days_before}d antes).`
          : "Lembrete mensal desativado.",
      });
    },
    [garage, mode, updateActiveGarage, readNotificationIds, persistReadIds]
  );

  const addCustomReminder = useCallback(
    (payload: Omit<CustomReminder, "id">) => {
      if (!garage) return;
      const newReminder: CustomReminder = {
        ...payload,
        id: `rem-${Date.now()}`,
      };
      const nextList = [newReminder, ...(garage.custom_reminders ?? [])];
      updateActiveGarage((prev) => ({ ...prev, custom_reminders: nextList }));
      if (mode === "personal") {
        void updateVehicleRemindersRemote(garage.vehicle.id, {
          custom_reminders: nextList,
        }).catch(() => {
          toast.error("Erro ao salvar lembrete no Supabase");
        });
      }
      toast.success("Lembrete criado", { description: newReminder.title });
    },
    [garage, mode, updateActiveGarage]
  );

  const deleteCustomReminder = useCallback(
    (id: string) => {
      if (!garage) return;
      const nextList = (garage.custom_reminders ?? []).filter(
        (r) => r.id !== id
      );
      updateActiveGarage((prev) => ({ ...prev, custom_reminders: nextList }));
      if (mode === "personal") {
        void updateVehicleRemindersRemote(garage.vehicle.id, {
          custom_reminders: nextList,
        }).catch(() => {
          toast.error("Erro ao remover lembrete no Supabase");
        });
      }
      toast("Lembrete removido");
    },
    [garage, mode, updateActiveGarage]
  );

  const addFuelLog = useCallback(
    async (payload: Omit<FuelLog, "id" | "vehicle_id">) => {
      if (!garage) return;
      const nextKm = Math.max(garage.vehicle.current_km, payload.odometer_km);
      const updatedVehicle: Vehicle = {
        ...garage.vehicle,
        current_km: nextKm,
        updated_at: new Date().toISOString(),
      };

      let savedFuel: FuelLog;
      let finalVehicle = updatedVehicle;

      if (mode === "personal") {
        const [createdFuel, savedVeh] = await Promise.all([
          createFuelLogRemote({
            ...payload,
            vehicle_id: garage.vehicle.id,
          }),
          nextKm !== garage.vehicle.current_km
            ? updateVehicleRemote(updatedVehicle)
            : Promise.resolve(garage.vehicle),
        ]);
        savedFuel = createdFuel;
        finalVehicle = savedVeh;
      } else {
        savedFuel = {
          ...payload,
          id: `fuel-${Date.now()}`,
          vehicle_id: garage.vehicle.id,
        };
      }

      updateActiveGarage((prev) => ({
        ...prev,
        vehicle: finalVehicle,
        fuel_logs: [savedFuel, ...(prev.fuel_logs ?? [])],
      }));

      setFuelModalOpen(false);
      setPreselectedStationId(null);
      toast.success("Abastecimento registrado", {
        description:
          nextKm > garage.vehicle.current_km
            ? `Odômetro atualizado para ${formatKm(nextKm)}.`
            : `R$ ${payload.total_amount.toFixed(2).replace(".", ",")} salvos no histórico.`,
      });
    },
    [garage, mode, updateActiveGarage]
  );

  const deleteFuelLog = useCallback(
    (id: string) => {
      updateActiveGarage((prev) => ({
        ...prev,
        fuel_logs: (prev.fuel_logs ?? []).filter((f) => f.id !== id),
      }));
      if (mode === "personal") {
        void deleteFuelLogRemote(id).catch(() => {
          toast.error("Erro ao remover abastecimento no Supabase");
        });
      }
      toast("Abastecimento removido");
    },
    [mode, updateActiveGarage]
  );

  const openFuelModalWithStation = useCallback(
    (stationId?: string | null) => {
      setPreselectedStationId(stationId ?? null);
      setFuelModalOpen(true);
    },
    []
  );

  const addGasStation = useCallback(
    async (
      station: Omit<GasStation, "id" | "created_at">
    ): Promise<GasStation | null> => {
      let created: GasStation;
      if (mode === "personal" && userId) {
        created = await createGasStationRemote(userId, station);
      } else {
        created = {
          ...station,
          id: `station-${Date.now()}`,
          created_at: new Date().toISOString(),
        };
      }
      updateMultiState((prev) => ({
        ...prev,
        gas_stations: [...(prev.gas_stations ?? []), created].sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
      }));
      toast.success("Posto cadastrado", { description: created.name });
      return created;
    },
    [mode, userId, updateMultiState]
  );

  const updateGasStation = useCallback(
    async (station: GasStation) => {
      const saved =
        mode === "personal" ? await updateGasStationRemote(station) : station;
      updateMultiState((prev) => ({
        ...prev,
        gas_stations: (prev.gas_stations ?? [])
          .map((s) => (s.id === saved.id ? saved : s))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));
      toast.success("Posto atualizado", { description: saved.name });
    },
    [mode, updateMultiState]
  );

  const deleteGasStation = useCallback(
    async (id: string) => {
      if (mode === "personal") {
        await deleteGasStationRemote(id);
      }
      updateMultiState((prev) => ({
        ...prev,
        gas_stations: (prev.gas_stations ?? []).filter((s) => s.id !== id),
      }));
      toast("Posto removido");
    },
    [mode, updateMultiState]
  );

  const addSavedPart = useCallback(
    (part: Omit<SavedPart, "id">) => {
      if (!garage) return;
      if (mode === "personal") {
        void createSavedPartRemote(garage.vehicle.id, part)
          .then((savedPart) => {
            updateActiveGarage((prev) => ({
              ...prev,
              saved_parts: [savedPart, ...(prev.saved_parts ?? [])],
            }));
            toast.success("Peça salva no guia", { description: savedPart.name });
          })
          .catch(() => {
            toast.error("Erro ao salvar peça no Supabase");
          });
        return;
      }
      const nextPart: SavedPart = { ...part, id: `part-${Date.now()}` };
      updateActiveGarage((prev) => ({
        ...prev,
        saved_parts: [nextPart, ...(prev.saved_parts ?? [])],
      }));
      toast.success("Peça salva no guia", { description: nextPart.name });
    },
    [garage, mode, updateActiveGarage]
  );

  const deleteSavedPart = useCallback(
    (id: string) => {
      updateActiveGarage((prev) => ({
        ...prev,
        saved_parts: (prev.saved_parts ?? []).filter((p) => p.id !== id),
      }));
      if (mode === "personal") {
        void deleteSavedPartRemote(id).catch(() => {
          toast.error("Erro ao remover peça no Supabase");
        });
      }
      toast("Peça removida");
    },
    [mode, updateActiveGarage]
  );

  const addSavedContact = useCallback(
    (contact: Omit<SavedContact, "id">) => {
      if (!garage) return;
      if (mode === "personal") {
        void createSavedContactRemote(garage.vehicle.id, contact)
          .then((savedContact) => {
            updateActiveGarage((prev) => ({
              ...prev,
              saved_contacts: [savedContact, ...(prev.saved_contacts ?? [])],
            }));
            toast.success("Contato salvo", { description: savedContact.name });
          })
          .catch(() => {
            toast.error("Erro ao salvar contato no Supabase");
          });
        return;
      }
      const nextContact: SavedContact = {
        ...contact,
        id: `contact-${Date.now()}`,
      };
      updateActiveGarage((prev) => ({
        ...prev,
        saved_contacts: [nextContact, ...(prev.saved_contacts ?? [])],
      }));
      toast.success("Contato salvo", { description: nextContact.name });
    },
    [garage, mode, updateActiveGarage]
  );

  const deleteSavedContact = useCallback(
    (id: string) => {
      updateActiveGarage((prev) => ({
        ...prev,
        saved_contacts: (prev.saved_contacts ?? []).filter((c) => c.id !== id),
      }));
      if (mode === "personal") {
        void deleteSavedContactRemote(id).catch(() => {
          toast.error("Erro ao remover contato no Supabase");
        });
      }
      toast("Contato removido");
    },
    [mode, updateActiveGarage]
  );

  const updateKm = useCallback(
    async (newKm: number): Promise<{ ok: boolean; error?: string }> => {
      if (!garage) return { ok: false, error: "Dados não carregados." };
      if (!Number.isFinite(newKm) || newKm < 0) {
        return { ok: false, error: "Digite uma quilometragem válida." };
      }
      if (newKm < garage.vehicle.current_km) {
        const msg = `Bloqueado: não pode ser menor que ${new Intl.NumberFormat(
          "pt-BR"
        ).format(garage.vehicle.current_km)} km.`;
        toast.error("Quilometragem inválida", { description: msg });
        return { ok: false, error: msg };
      }

      const updatedVehicle: Vehicle = {
        ...garage.vehicle,
        current_km: Math.round(newKm),
        updated_at: new Date().toISOString(),
      };

      if (mode === "personal") {
        const saved = await updateVehicleRemote(updatedVehicle);
        updateActiveGarage((prev) => ({ ...prev, vehicle: saved }));
      } else {
        updateActiveGarage((prev) => ({ ...prev, vehicle: updatedVehicle }));
      }
      toast.success("Odômetro atualizado", {
        description: `${formatKm(Math.round(newKm))} — prazos recalculados.`,
      });
      return { ok: true };
    },
    [garage, mode, updateActiveGarage]
  );

  const registerService = useCallback(
    async (target: EvaluatedMaintenanceItem, payload: ServicePayload) => {
      if (!garage) return;
      const updatedItem: MaintenanceItem = {
        id: target.id,
        vehicle_id: target.vehicle_id,
        name: target.name,
        category: target.category,
        region_hotspot: target.region_hotspot,
        description: target.description,
        interval_km: target.interval_km,
        interval_months: target.interval_months,
        last_service_km: payload.service_km,
        last_service_date: payload.service_date,
        warning_km_threshold: target.warning_km_threshold,
        warning_days_threshold: target.warning_days_threshold,
        estimated_cost: target.estimated_cost ?? null,
        needs_verification: false,
        part_code: target.part_code ?? "",
      };

      const nextVehicleKm = Math.max(
        garage.vehicle.current_km,
        payload.service_km
      );
      const updatedVehicle: Vehicle = {
        ...garage.vehicle,
        current_km: nextVehicleKm,
        updated_at: new Date().toISOString(),
      };

      if (mode === "personal") {
        const [savedItem, savedLog, savedVehicle] = await Promise.all([
          updateItemRemote(updatedItem),
          createLogRemote({
            vehicle_id: garage.vehicle.id,
            item_id: updatedItem.id,
            item_name: updatedItem.name,
            service_date: payload.service_date,
            service_km: payload.service_km,
            cost: payload.cost,
            location: payload.location,
            notes: payload.notes,
          }),
          nextVehicleKm !== garage.vehicle.current_km
            ? updateVehicleRemote(updatedVehicle)
            : Promise.resolve(garage.vehicle),
        ]);

        updateActiveGarage((prev) => ({
          ...prev,
          vehicle: savedVehicle,
          items: prev.items.map((it) =>
            it.id === savedItem.id ? savedItem : it
          ),
          logs: [savedLog, ...prev.logs],
        }));
      } else {
        const newLog: MaintenanceLog = {
          id: `log-${Date.now()}`,
          vehicle_id: garage.vehicle.id,
          item_id: updatedItem.id,
          item_name: updatedItem.name,
          service_date: payload.service_date,
          service_km: payload.service_km,
          cost: payload.cost,
          location: payload.location,
          notes: payload.notes,
          created_at: new Date().toISOString(),
        };

        updateActiveGarage((prev) => ({
          ...prev,
          vehicle: updatedVehicle,
          items: prev.items.map((it) =>
            it.id === updatedItem.id ? updatedItem : it
          ),
          logs: [newLog, ...prev.logs],
        }));
      }
      setServiceTarget(null);
      toast.success("Serviço registrado", {
        description: `${target.name} renovado para o próximo ciclo.`,
      });
    },
    [garage, mode, updateActiveGarage]
  );

  const saveItem = useCallback(
    async (item: MaintenanceItem, isNew: boolean) => {
      if (!garage) return;
      if (mode === "personal") {
        if (isNew) {
          const payload = {
            vehicle_id: item.vehicle_id,
            name: item.name,
            category: item.category,
            region_hotspot: item.region_hotspot,
            description: item.description,
            interval_km: item.interval_km,
            interval_months: item.interval_months,
            last_service_km: item.last_service_km,
            last_service_date: item.last_service_date,
            warning_km_threshold: item.warning_km_threshold,
            warning_days_threshold: item.warning_days_threshold,
            estimated_cost: item.estimated_cost ?? null,
            needs_verification: Boolean(item.needs_verification),
            part_code: item.part_code ?? "",
          };
          const created = await createItemRemote(payload);
          updateActiveGarage((prev) => ({
            ...prev,
            items: [...prev.items, created],
          }));
        } else {
          const updated = await updateItemRemote(item);
          updateActiveGarage((prev) => ({
            ...prev,
            items: prev.items.map((it) =>
              it.id === updated.id ? updated : it
            ),
          }));
        }
      } else {
        updateActiveGarage((prev) => ({
          ...prev,
          items: isNew
            ? [...prev.items, item]
            : prev.items.map((it) => (it.id === item.id ? item : it)),
        }));
      }
      setItemModalTarget({ open: false, item: null });
      toast.success(isNew ? "Item criado" : "Item atualizado", {
        description: item.name,
      });
    },
    [garage, mode, updateActiveGarage]
  );

  const toggleItemVerification = useCallback(
    async (item: MaintenanceItem, needsVerification: boolean) => {
      if (!garage) return;
      const nextItem: MaintenanceItem = {
        ...item,
        needs_verification: needsVerification,
      };
      if (mode === "personal") {
        const updated = await updateItemRemote(nextItem);
        updateActiveGarage((prev) => ({
          ...prev,
          items: prev.items.map((it) => (it.id === updated.id ? updated : it)),
        }));
      } else {
        updateActiveGarage((prev) => ({
          ...prev,
          items: prev.items.map((it) => (it.id === nextItem.id ? nextItem : it)),
        }));
      }
      toast.info(
        needsVerification ? "Marcado como A verificar" : "Histórico restaurado",
        {
          description: needsVerification
            ? `${item.name} saiu dos alertas de atraso até você conferir ou realizar.`
            : `${item.name} voltou a contar pelos prazos normais.`,
        }
      );
    },
    [garage, mode, updateActiveGarage]
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      if (!garage) return;
      if (mode === "personal") {
        await deleteItemRemote(itemId);
      }
      updateActiveGarage((prev) => ({
        ...prev,
        items: prev.items.filter((it) => it.id !== itemId),
      }));
      setItemModalTarget({ open: false, item: null });
      toast("Item removido da lista de manutenções");
    },
    [garage, mode, updateActiveGarage]
  );

  const saveVehicle = useCallback(
    async (updated: Vehicle) => {
      if (!garage) return;
      if (mode === "personal") {
        const saved = await updateVehicleRemote(updated);
        updateActiveGarage((prev) => ({ ...prev, vehicle: saved }));
      } else {
        updateActiveGarage((prev) => ({ ...prev, vehicle: updated }));
      }
      toast.success("Perfil do veículo salvo", {
        description: "Especificações atualizadas com sucesso.",
      });
    },
    [garage, mode, updateActiveGarage]
  );

  const authenticate = useCallback(async (uid: string, email: string) => {
    setAuthModalOpen(false);
    setLoadingPersonal(true);
    try {
      const personal = await loadPersonalMultiGarage(uid);
      setMultiState(personal);
      setMode("personal");
      setUserId(uid);
      setUserEmail(email);
      toast.success("Modo Pessoal ativado", {
        description: `Conectado como ${email}.`,
      });
    } finally {
      setLoadingPersonal(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    const demo = loadDemoMultiGarage();
    setMultiState(demo);
    setMode("demo");
    setUserId(null);
    setUserEmail(null);
    toast("Você voltou para o Modo Demo");
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = resetDemoMultiGarage();
    setMultiState(fresh);
    persistReadIds([]);
    toast.info("Modo Demo restaurado", {
      description: "Garagem de exemplo (Onix + CG 160) reiniciada.",
    });
  }, [persistReadIds]);

  return (
    <GarageContext.Provider
      value={{
        garage,
        garages,
        activeVehicleId,
        vehiclesSummary,
        todayIso,
        mode,
        userEmail,
        loadingPersonal,
        evaluatedItems,
        counts,
        healthScore,
        selectVehicle,
        createVehicle,
        deleteVehicle,
        notifications,
        readNotificationIds,
        unreadCount,
        markNotificationRead,
        markAllNotificationsRead,
        insuranceReminder,
        updateInsuranceReminder,
        customReminders,
        addCustomReminder,
        deleteCustomReminder,
        fuelLogs,
        addFuelLog,
        deleteFuelLog,
        gasStations,
        addGasStation,
        updateGasStation,
        deleteGasStation,
        preselectedStationId,
        openFuelModalWithStation,
        savedParts,
        addSavedPart,
        deleteSavedPart,
        savedContacts,
        addSavedContact,
        deleteSavedContact,
        fuelModalOpen,
        setFuelModalOpen,
        updateKm,
        registerService,
        saveItem,
        toggleItemVerification,
        deleteItem,
        saveVehicle,
        authenticate,
        signOut,
        resetDemo,
        serviceTarget,
        openServiceModal: setServiceTarget,
        itemModalTarget,
        openItemModal: (item) => setItemModalTarget({ open: true, item }),
        closeItemModal: () => setItemModalTarget({ open: false, item: null }),
        authModalOpen,
        setAuthModalOpen,
      }}
    >
      {children}
    </GarageContext.Provider>
  );
}

export function useGarage() {
  const ctx = useContext(GarageContext);
  if (!ctx) {
    throw new Error("useGarage must be used within GarageProvider");
  }
  return ctx;
}

const express = require("express");
const router = express.Router();
const {
  findMany,
  findOne,
  insert,
  update,
  deleteRecord,
  query,
  getConnection,
  useSQLiteFallback,
} = require("../config/database-production");

// Qualquer agendamento que NÃO seja cancelado ocupa o horário (confirmado, concluído, etc.)
// Assim a disponibilidade não mostra horário livre quando já tem alguém marcado/concluído.
// IMPORTANTE: Esta lógica apenas LÊ agendamentos existentes para calcular disponibilidade.
// Nunca excluímos nem alteramos agendamentos já salvos por causa dessas verificações.
const STATUS_OCCUPIES_SLOT =
  "LOWER(TRIM(COALESCE(status, ''))) NOT IN ('cancelled', 'cancelado', 'cancel')";

// Função para formatar data brasileira
const formatDateBR = (dateStr) => {
  try {
    let date;

    // Se for null ou undefined, retornar mensagem padrão
    if (!dateStr) {
      console.error("❌ [formatDateBR] Data vazia ou undefined recebida");
      return "Data não disponível";
    }

    // Se já for um objeto Date
    if (dateStr instanceof Date) {
      date = dateStr;
    }
    // Se for string no formato YYYY-MM-DD (formato ISO)
    else if (
      typeof dateStr === "string" &&
      dateStr.match(/^\d{4}-\d{2}-\d{2}$/)
    ) {
      // Adicionar horário para evitar problemas de timezone
      date = new Date(dateStr + "T12:00:00");
    }
    // Se for string no formato YYYY-MM-DD com hora (formato ISO completo)
    else if (
      typeof dateStr === "string" &&
      dateStr.match(/^\d{4}-\d{2}-\d{2}T/)
    ) {
      date = new Date(dateStr);
    }
    // Se for string no formato DD/MM/YYYY
    else if (
      typeof dateStr === "string" &&
      dateStr.match(/^\d{2}\/\d{2}\/\d{4}$/)
    ) {
      const [day, month, year] = dateStr.split("/");
      date = new Date(`${year}-${month}-${day}T12:00:00`);
    }
    // Tentar parsear como string de data genérica
    else if (typeof dateStr === "string") {
      // Tentar remover espaços e caracteres extras
      const cleanDateStr = dateStr.trim();
      date = new Date(cleanDateStr);
    }
    // Fallback: tentar criar Date diretamente
    else {
      date = new Date(dateStr);
    }

    // Verificar se a data é válida
    if (isNaN(date.getTime())) {
      console.error(
        "❌ [formatDateBR] Data inválida recebida:",
        dateStr,
        "Tipo:",
        typeof dateStr
      );
      // Tentar extrair apenas a parte da data se for uma string longa
      if (typeof dateStr === "string") {
        const dateMatch = dateStr.match(/(\d{4}-\d{2}-\d{2})/);
        if (dateMatch) {
          date = new Date(dateMatch[1] + "T12:00:00");
          if (!isNaN(date.getTime())) {
            return date.toLocaleDateString("pt-BR", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            });
          }
        }
      }
      // Retornar a string original se não conseguir formatar
      return dateStr || "Data não disponível";
    }

    return date.toLocaleDateString("pt-BR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch (error) {
    console.error(
      "❌ [formatDateBR] Erro ao formatar data:",
      error,
      "Valor recebido:",
      dateStr
    );
    return dateStr || "Data não disponível";
  }
};

// Função para formatar horário brasileiro
const formatTimeBR = (timeStr) => {
  return timeStr;
};

// White-label: personalize no .env para cada cliente
const OWNER_WHATSAPP = process.env.OWNER_WHATSAPP || "5511900000000";
const STUDIO_NAME = process.env.STUDIO_NAME || "Seu estúdio de unhas";
const STUDIO_ADDRESS =
  process.env.STUDIO_ADDRESS ||
  "Configure STUDIO_ADDRESS no arquivo .env com o endereço completo.";
const STUDIO_PHONE_DISPLAY =
  process.env.STUDIO_PHONE_DISPLAY || "(00) 00000-0000";

// Função para gerar mensagem WhatsApp para a EMPREENDEDORA (notificação de novo agendamento)
const generateOwnerWhatsAppNotification = (appointmentData) => {
  const dataBR = formatDateBR(appointmentData.date);
  const horario = formatTimeBR(appointmentData.time);
  const serviceName =
    appointmentData.service_name || appointmentData.serviceName || "—";

  const message = `📋 *NOVO AGENDAMENTO*

👤 *Cliente:* ${appointmentData.name || "—"}
📱 *Telefone:* ${appointmentData.phone || "—"}
💅 *Serviço:* ${serviceName}
📅 *Data:* ${dataBR}
⏰ *Horário:* ${horario}
${appointmentData.notes ? `📝 *Observações:* ${appointmentData.notes}` : ""}`;

  const encodedMessage = encodeURIComponent(message);
  const whatsappUrl = `https://wa.me/${OWNER_WHATSAPP.replace(
    /\D/g,
    ""
  )}?text=${encodedMessage}`;

  return {
    url: whatsappUrl,
    message: message,
    phone: OWNER_WHATSAPP,
  };
};

// Função para gerar lembrete WhatsApp para a CLIENTE
const generateClientWhatsAppReminder = (appointmentData) => {
  const clientPhone = appointmentData.phone.replace(/\D/g, ""); // Remover caracteres não numéricos
  const phoneWithCountryCode = clientPhone.startsWith("55")
    ? clientPhone
    : `55${clientPhone}`;

  // Log para debug
  console.log(
    "🔍 [generateClientWhatsAppReminder] appointmentData.date:",
    appointmentData.date
  );
  console.log(
    "🔍 [generateClientWhatsAppReminder] Tipo:",
    typeof appointmentData.date
  );

  const dataBR = formatDateBR(appointmentData.date);
  const horario = formatTimeBR(appointmentData.time);

  console.log("🔍 [generateClientWhatsAppReminder] Data formatada:", dataBR);

  const message = `✨ *AGENDAMENTO CONFIRMADO!*

Olá ${appointmentData.name}! 👋

Seu agendamento foi confirmado com sucesso:

💅 *Serviço:* ${appointmentData.service_name}
📅 *Data:* ${dataBR}
⏰ *Horário:* ${horario}
${appointmentData.notes ? `📝 *Observações:* ${appointmentData.notes}` : ""}

📍 *Local:* ${STUDIO_NAME}
${STUDIO_ADDRESS}
📱 *Contato:* ${STUDIO_PHONE_DISPLAY}

🎯 *IMPORTANTE:*
• Chegue com 10 minutos de antecedência
• Em caso de imprevisto, entre em contato`;

  const encodedMessage = encodeURIComponent(message);
  const whatsappUrl = `https://wa.me/${phoneWithCountryCode}?text=${encodedMessage}`;

  return {
    url: whatsappUrl,
    message: message,
    phone: phoneWithCountryCode,
  };
};

// Funções auxiliares
const addMinutes = (time, minutes) => {
  const [hours, mins] = time.split(":").map(Number);
  const totalMinutes = hours * 60 + mins + minutes;
  const newHours = Math.floor(totalMinutes / 60);
  const newMins = totalMinutes % 60;
  return `${newHours.toString().padStart(2, "0")}:${newMins
    .toString()
    .padStart(2, "0")}`;
};

// Normaliza horário para HH:MM para evitar duplicatas no SQLite (onde "14:00" !== "14:00:00")
const normalizeTime = (time) => {
  if (!time || typeof time !== "string") return time;
  const trimmed = String(time).trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return trimmed;
  const h = String(parseInt(match[1], 10)).padStart(2, "0");
  const m = String(parseInt(match[2], 10)).padStart(2, "0");
  return `${h}:${m}`;
};

const generateTimeSlots = async (date, serviceDuration) => {
  const slots = [];

  // Verificar se a data está em um período bloqueado
  try {
    const blockedCheck = await query(
      `SELECT * FROM blocked_periods 
       WHERE $1::date >= start_date AND $1::date <= end_date`,
      [date]
    );

    if (blockedCheck.rows && blockedCheck.rows.length > 0) {
      console.log(
        `🚫 Data ${date} está bloqueada: ${
          blockedCheck.rows[0].reason || "Período bloqueado"
        }`
      );
      return []; // Retornar array vazio - período bloqueado
    }
  } catch (error) {
    // Se a tabela não existir, continuar normalmente (fail-safe)
    if (error.message && error.message.includes("does not exist")) {
      console.log(
        "ℹ️ Tabela blocked_periods não existe ainda, continuando sem verificação de bloqueio"
      );
    } else {
      console.warn(
        "⚠️ Erro ao verificar períodos bloqueados (continuando):",
        error.message
      );
    }
    // Continuar mesmo se houver erro na verificação
  }

  // Verificar dia da semana (0 = Domingo, 1 = Segunda, ..., 6 = Sábado)
  // IMPORTANTE: Usar UTC para evitar problemas de fuso horário
  const dateObj = new Date(date + "T12:00:00Z"); // Usar meio-dia UTC para garantir dia correto
  const dayOfWeek = dateObj.getUTCDay(); // 0-6
  const isSunday = dayOfWeek === 0;
  const isMonday = dayOfWeek === 1;
  const isSaturday = dayOfWeek === 6;
  const isWeekday = dayOfWeek >= 2 && dayOfWeek <= 5; // Terça a Sexta (Segunda fechado)

  // DEBUG: Log detalhado para verificar detecção do dia
  console.log(
    `🔍 DEBUG - Data: ${date}, dayOfWeek: ${dayOfWeek}, isSaturday: ${isSaturday}, isWeekday: ${isWeekday}`
  );

  // Salão fechado domingo e segunda-feira
  if (isSunday || isMonday) {
    console.log(`🚫 Salão fechado - ${isSunday ? "Domingo" : "Segunda-feira"}`);
    return []; // Retornar array vazio - sem horários disponíveis
  }

  // Horários de funcionamento
  // Terça a Sexta: 9h, 11h, 14h, 16h, 18h
  // Sábado: 9h, 11h, 14h
  const morningStart = 9;
  const morningEnd = 11;
  const afternoonStart = 14;
  const afternoonEnd = isSaturday ? 14 : 18; // Sábado só até 14h, semana até 18h

  // Verificar se é hoje
  const today = new Date();
  const isToday = date === today.toISOString().split("T")[0];
  const currentTime = today.toTimeString().split(" ")[0].substring(0, 5);

  const dayName = isSaturday
    ? "Sábado"
    : isWeekday
    ? "Dia útil (Ter-Sex)"
    : "Domingo";
  console.log(`Gerando horários para data: ${date} (${dayName})`);
  console.log(
    `Horários de funcionamento: ${morningStart}h-${morningEnd}h e ${afternoonStart}h${
      isSaturday ? "" : `-${afternoonEnd}h`
    }`
  );
  console.log(`É hoje? ${isToday}`);
  if (isToday) {
    console.log(`Hora atual: ${currentTime}`);
  }

  // Período da manhã: 9h-11h (9h e 11h)
  for (let hour = morningStart; hour <= morningEnd; hour += 2) {
    const timeStr = `${hour.toString().padStart(2, "0")}:00`;

    // Se for hoje, verificar se o horário já passou
    if (isToday) {
      // Adicionar margem de 30 minutos para hoje
      const marginMinutes = 30;
      const currentTotalMinutes =
        parseInt(currentTime.split(":")[0]) * 60 +
        parseInt(currentTime.split(":")[1]) +
        marginMinutes;
      const slotTotalMinutes = hour * 60;

      if (slotTotalMinutes <= currentTotalMinutes) {
        console.log(
          `⏰ ${timeStr} - Horário já passou ou muito próximo (hoje)`
        );
        continue;
      }
    }

    const endTime = addMinutes(timeStr, serviceDuration);
    const endTimeHour = parseInt(endTime.split(":")[0]);

    // Permitir agendamento às 11h (termina às 13h)
    if (endTimeHour <= 13) {
      slots.push(timeStr);
      console.log(`✅ Horário manhã adicionado: ${timeStr} - ${endTime}`);
    } else {
      console.log(
        `❌ Horário manhã não cabe: ${timeStr} - ${endTime} (termina às 13:00)`
      );
    }
  }

  // Período da tarde: 14h, 16h, 18h (segunda a sexta) ou apenas 14h (sábado)
  if (isSaturday) {
    // Sábado: apenas 14h
    const timeStr = "14:00";

    // Se for hoje, verificar se o horário já passou
    if (isToday) {
      const marginMinutes = 30;
      const currentTotalMinutes =
        parseInt(currentTime.split(":")[0]) * 60 +
        parseInt(currentTime.split(":")[1]) +
        marginMinutes;
      const slotTotalMinutes = 14 * 60;

      if (slotTotalMinutes <= currentTotalMinutes) {
        console.log(
          `⏰ ${timeStr} - Horário já passou ou muito próximo (hoje)`
        );
      } else {
        const endTime = addMinutes(timeStr, serviceDuration);
        const endTimeHour = parseInt(endTime.split(":")[0]);
        if (endTimeHour <= 16) {
          slots.push(timeStr);
          console.log(`✅ Horário sábado adicionado: ${timeStr} - ${endTime}`);
        }
      }
    } else {
      // Não é hoje, adicionar 14h diretamente
      const endTime = addMinutes(timeStr, serviceDuration);
      const endTimeHour = parseInt(endTime.split(":")[0]);
      if (endTimeHour <= 16) {
        slots.push(timeStr);
        console.log(`✅ Horário sábado adicionado: ${timeStr} - ${endTime}`);
      }
    }
  } else {
    // Terça a Sexta: 14h, 16h, 18h
    for (let hour = afternoonStart; hour <= afternoonEnd; hour += 2) {
      const timeStr = `${hour.toString().padStart(2, "0")}:00`;

      // Se for hoje, verificar se o horário já passou
      if (isToday) {
        // Adicionar margem de 30 minutos para hoje
        const marginMinutes = 30;
        const currentTotalMinutes =
          parseInt(currentTime.split(":")[0]) * 60 +
          parseInt(currentTime.split(":")[1]) +
          marginMinutes;
        const slotTotalMinutes = hour * 60;

        if (slotTotalMinutes <= currentTotalMinutes) {
          console.log(
            `⏰ ${timeStr} - Horário já passou ou muito próximo (hoje)`
          );
          continue;
        }
      }

      const endTime = addMinutes(timeStr, serviceDuration);
      const endTimeHour = parseInt(endTime.split(":")[0]);

      // Verificar limite baseado no dia
      const maxEndHour = 20; // Semana termina às 20h
      if (endTimeHour <= maxEndHour) {
        slots.push(timeStr);
        console.log(`✅ Horário tarde adicionado: ${timeStr} - ${endTime}`);
      } else {
        console.log(
          `❌ Horário tarde não cabe: ${timeStr} - ${endTime} (termina às ${maxEndHour}:00)`
        );
      }
    }
  }

  console.log(`Total de horários gerados: ${slots.length}`);
  return slots;
};

// Verificação de horário disponível para SQLite (query simples, sem sintaxe PostgreSQL)
const isTimeAvailableSQLite = async (date, time, serviceDuration) => {
  const startTime = normalizeTime(time);
  const endTime = addMinutes(startTime, serviceDuration);
  try {
    const rows = await query(
      `SELECT id, time, duration FROM appointments 
       WHERE date = ? AND ${STATUS_OCCUPIES_SLOT}`,
      [date]
    );
    const list = rows.rows || rows;
    for (const row of list) {
      const existingStart = normalizeTime(String(row.time));
      const existingEnd = addMinutes(existingStart, row.duration || 120);
      if (existingStart < endTime && existingEnd > startTime) return false;
    }
    return true;
  } catch (e) {
    console.warn("⚠️ isTimeAvailableSQLite:", e.message);
    return true;
  }
};

const isTimeAvailable = async (date, time, serviceDuration) => {
  try {
    const startTime = time;
    const endTime = addMinutes(time, serviceDuration);

    // Com SQLite usamos verificação simples
    if (useSQLiteFallback && useSQLiteFallback()) {
      return isTimeAvailableSQLite(date, time, serviceDuration);
    }

    // Primeiro, verificar se a data está em um período bloqueado
    try {
      const blockedCheck = await query(
        `SELECT * FROM blocked_periods 
         WHERE $1::date >= start_date AND $1::date <= end_date`,
        [date]
      );

      if (blockedCheck.rows && blockedCheck.rows.length > 0) {
        console.log(
          `🚫 Data ${date} está bloqueada: ${
            blockedCheck.rows[0].reason || "Período bloqueado"
          }`
        );
        return false; // Data bloqueada - não disponível
      }
    } catch (blockedError) {
      // Se a tabela não existir, continuar normalmente (fail-safe)
      if (
        blockedError.message &&
        blockedError.message.includes("does not exist")
      ) {
        console.log(
          "ℹ️ Tabela blocked_periods não existe ainda, continuando sem verificação de bloqueio"
        );
      } else {
        console.warn(
          "⚠️ Erro ao verificar períodos bloqueados (continuando):",
          blockedError.message
        );
      }
      // Continuar mesmo se houver erro na verificação
    }

    // Buscar agendamentos conflitantes (sem logs excessivos)

    // Buscar agendamentos conflitantes (PostgreSQL)
    // Verifica se há sobreposição de horários:
    // Dois intervalos se sobrepõem se: existing_start < new_end AND existing_end > new_start
    // Onde:
    // - existing_start = time (início do agendamento existente)
    // - existing_end = time + duration (fim do agendamento existente)
    // - new_start = startTime (início do novo agendamento)
    // - new_end = endTime (fim do novo agendamento)

    // Considerar qualquer agendamento NÃO cancelado (confirmado, concluído, etc.) como ocupando o horário
    const conflictingAppointments = await query(
      `
       SELECT id, time, duration, name, status, date 
       FROM appointments 
       WHERE date = $1::date 
       AND (${STATUS_OCCUPIES_SLOT})
       AND (
         -- Verificar sobreposição: existing_start < new_end AND existing_end > new_start
         -- Isso cobre todos os casos: horários iguais, parcialmente sobrepostos, completamente dentro, etc.
         (
           -- Caso 1: Horário exato igual (mesmo horário de início)
           time::time = $3::time
           OR
           -- Caso 2: Sobreposição geral (existing_start < new_end AND existing_end > new_start)
           (time::time < $2::time AND (time + (COALESCE(duration, 120) || ' minutes')::interval)::time > $3::time)
         )
       )
     `,
      [date, endTime, startTime]
    );

    console.log(`🔍 Query de conflito executada:`);
    console.log(`   - Data: ${date}`);
    console.log(`   - Novo horário: ${startTime} - ${endTime}`);
    console.log(
      `   - Agendamentos conflitantes encontrados: ${conflictingAppointments.rows.length}`
    );

    if (conflictingAppointments.rows.length > 0) {
      console.log(`❌ DETALHES DOS CONFLITOS:`);
      conflictingAppointments.rows.forEach((conflict, idx) => {
        const conflictStart = conflict.time;
        const conflictEnd = addMinutes(conflict.time, conflict.duration || 120);
        console.log(`   Conflito ${idx + 1}:`);
        console.log(`     - ID: ${conflict.id}`);
        console.log(`     - Nome: ${conflict.name}`);
        console.log(`     - Horário: ${conflictStart} - ${conflictEnd}`);
        console.log(`     - Duração: ${conflict.duration}min`);
        console.log(`     - Status: ${conflict.status || "NULL"}`);
        console.log(
          `     - Sobreposição: ${conflictStart} < ${endTime} AND ${conflictEnd} > ${startTime}`
        );
      });
    }

    const isAvailable = conflictingAppointments.rows.length === 0;

    return isAvailable;
  } catch (error) {
    console.error("❌ Erro ao verificar disponibilidade:", error);
    console.error("❌ Stack trace:", error.stack);
    throw error;
  }
};

// GET /api/appointments - Buscar todos os agendamentos
router.get("/", async (req, res) => {
  try {
    console.log("📅 Buscando todos os agendamentos...");

    const appointments = await findMany(
      "appointments",
      {},
      "date DESC, time DESC"
    );

    console.log(`✅ ${appointments.length} agendamentos encontrados`);

    // Normalizar status do português para inglês para compatibilidade com frontend
    const normalizeStatus = (status) => {
      if (!status) return "confirmed";
      const statusLower = String(status).toLowerCase();
      if (statusLower === "confirmado") return "confirmed";
      if (statusLower === "concluído" || statusLower === "concluido")
        return "completed";
      if (statusLower === "cancelado") return "cancelled";
      return statusLower;
    };

    // Normalizar todos os agendamentos
    const normalizedAppointments = appointments.map((apt) => ({
      ...apt,
      status: normalizeStatus(apt.status),
      // Garantir campos padronizados
      createdAt: apt.created_at || apt.createdAt || apt.created_at,
      serviceName: apt.service_name || apt.serviceName || apt.service_name,
    }));

    console.log(
      `📋 Status normalizados:`,
      normalizedAppointments.map((apt) => ({ id: apt.id, status: apt.status }))
    );

    res.json(normalizedAppointments);
  } catch (error) {
    console.error("❌ Erro ao buscar agendamentos:", error);
    console.error("❌ Stack trace:", error.stack);
    res.status(500).json({
      error: "Erro ao carregar agendamentos",
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// Caminho 100% SQLite (evita falhar na primeira query com PostgreSQL)
async function createAppointmentWithSqliteOnly(
  req,
  res,
  appointmentData,
  duration
) {
  try {
    const sqlite = require("../config/database-sqlite");
    await sqlite.initDatabase();
    const normalizedStatus = (appointmentData.status || "confirmado")
      .toLowerCase()
      .trim();
    const statusNorm =
      normalizedStatus === "confirmed" ? "confirmado" : normalizedStatus;
    const timeNorm = normalizeTime(appointmentData.time);
    const newAppointment = {
      service_id: appointmentData.serviceId,
      service_name: appointmentData.serviceName,
      date: appointmentData.date,
      time: timeNorm,
      name: appointmentData.name,
      phone: appointmentData.phone,
      notes: appointmentData.notes || "",
      status: statusNorm,
      duration: duration,
    };
    let rows = [];
    try {
      const result = await sqlite.query(
        `SELECT id, time, duration FROM appointments 
       WHERE date = ? AND ${STATUS_OCCUPIES_SLOT}`,
        [appointmentData.date]
      );
      rows = result && result.rows ? result.rows : [];
    } catch (queryErr) {
      console.warn(
        "⚠️ [SQLite] Query de conflito (ignorando):",
        queryErr.message
      );
    }
    const startTime = timeNorm;
    const endTime = addMinutes(startTime, duration);
    for (const row of rows) {
      const existingStart = normalizeTime(String(row.time));
      const existingEnd = addMinutes(existingStart, row.duration || 120);
      if (existingStart < endTime && existingEnd > startTime) {
        return res.status(409).json({
          error: "Este horário já está ocupado. Escolha outro horário.",
          mobile_friendly: true,
          conflict: true,
        });
      }
    }
    let savedAppointment;
    try {
      savedAppointment = await sqlite.insert("appointments", newAppointment);
    } catch (insertErr) {
      if (
        insertErr.message &&
        (insertErr.message.includes("UNIQUE") ||
          insertErr.message.includes("SQLITE_CONSTRAINT"))
      ) {
        return res.status(409).json({
          error: "Este horário já está ocupado. Escolha outro horário.",
          mobile_friendly: true,
          conflict: true,
        });
      }
      throw insertErr;
    }
    const appointmentDate = savedAppointment?.date || appointmentData.date;
    let whatsappReminder = { url: null, message: "" };
    try {
      const ownerNotification = generateOwnerWhatsAppNotification({
        ...savedAppointment,
        date: appointmentDate,
        service_name:
          savedAppointment?.service_name || appointmentData.serviceName,
        name: savedAppointment?.name || appointmentData.name,
        phone: savedAppointment?.phone || appointmentData.phone,
        notes: savedAppointment?.notes || appointmentData.notes,
      });
      whatsappReminder = {
        url: ownerNotification.url,
        message:
          "Envie esta confirmação para a empreendedora (Izabela) via WhatsApp.",
      };
    } catch (e) {
      console.warn("⚠️ WhatsApp URL:", e.message);
    }
    console.log(
      "✅ [POST] Agendamento salvo (SQLite only):",
      savedAppointment?.id
    );
    return res.status(201).json({
      success: true,
      message: "Agendamento criado com sucesso!",
      mobile_friendly: true,
      appointment: savedAppointment || newAppointment,
      next_step: "WhatsApp abrirá para enviar a confirmação à empreendedora",
      whatsapp_reminder: whatsappReminder,
      whatsapp_client: { url: null, message: "" },
    });
  } catch (err) {
    console.error("❌ [POST] createAppointmentWithSqliteOnly:", err.message);
    console.error("❌ Stack:", err.stack);
    if (!res.headersSent) {
      res.status(500).json({
        error: "Erro ao salvar agendamento no banco local.",
        mobile_friendly: true,
        retry: true,
        details: err.message || undefined,
      });
    }
  }
}

// POST /api/appointments - Criar novo agendamento
router.post("/", async (req, res) => {
  try {
    console.log("📱 Criando novo agendamento - Mobile First!");
    console.log(`📱 User-Agent: ${req.headers["user-agent"] || "Unknown"}`);
    console.log(`📱 Origin: ${req.headers["origin"] || "Unknown"}`);

    const appointmentData = req.body;
    console.log("📱 Dados recebidos:", appointmentData);

    // Validar dados obrigatórios
    const requiredFields = [
      "serviceId",
      "serviceName",
      "date",
      "time",
      "name",
      "phone",
    ];
    const missingFields = requiredFields.filter(
      (field) => !appointmentData[field]
    );

    if (missingFields.length > 0) {
      console.log(`❌ Campos faltando: ${missingFields}`);
      return res.status(400).json({
        error: `Campos obrigatórios: ${missingFields.join(", ")}`,
        mobile_friendly: true,
        missing_fields: missingFields,
      });
    }

    const duration = appointmentData.duration || 120;
    // Normalizar horário para formato único (evita duplicatas no SQLite: "14:00" vs "14:00:00")
    appointmentData.time = normalizeTime(appointmentData.time);

    // Usar SQLite quando: sem DATABASE_URL OU requisição vinda de localhost (sempre salvar local)
    const hasDatabaseUrl =
      process.env.DATABASE_URL &&
      typeof process.env.DATABASE_URL === "string" &&
      process.env.DATABASE_URL.trim() !== "";
    const isLocalhost =
      req.get("host") && String(req.get("host")).includes("localhost");
    const useSqliteOnly = !hasDatabaseUrl || isLocalhost;

    if (useSqliteOnly) {
      console.log(
        "📂 [POST] Usando caminho SQLite (sem PostgreSQL nesta requisição)."
      );
      return await createAppointmentWithSqliteOnly(
        req,
        res,
        appointmentData,
        duration
      );
    }

    console.log(
      `🔍 [POST /api/appointments] Verificando disponibilidade para: ${appointmentData.date} ${appointmentData.time} (${duration}min)`
    );

    // Buscar todos os agendamentos do dia que ocupam horário (não cancelados) para debug
    const allDayAppointments = await query(
      `SELECT id, time, duration, name, status, date
       FROM appointments
       WHERE date = $1::date
       AND (${STATUS_OCCUPIES_SLOT})
       ORDER BY time ASC`,
      [appointmentData.date]
    );
    console.log(
      `📋 [POST /api/appointments] Agendamentos do dia (não cancelados) ${appointmentData.date}:`,
      allDayAppointments.rows
    );

    const available = await isTimeAvailable(
      appointmentData.date,
      appointmentData.time,
      duration
    );

    if (!available) {
      console.log(
        "❌ [POST /api/appointments] Horário NÃO disponível - BLOQUEANDO criação do agendamento"
      );

      return res.status(409).json({
        error: "Este horário já está ocupado. Escolha outro horário.",
        mobile_friendly: true,
        conflict: true,
        suggestion: "Escolha outro horário",
        debug:
          process.env.NODE_ENV === "development"
            ? {
                date: appointmentData.date,
                time: appointmentData.time,
                duration: duration,
                existing_appointments: allDayAppointments.rows,
              }
            : undefined,
      });
    }

    console.log(
      "✅ [POST /api/appointments] Horário disponível - prosseguindo com criação"
    );

    // Normalizar status para garantir consistência com o índice único
    // O índice verifica LOWER(TRIM(COALESCE(status, ''))) IN ('confirmed', 'confirmado')
    let normalizedStatus = (appointmentData.status || "confirmado")
      .toLowerCase()
      .trim();
    if (normalizedStatus === "confirmed") {
      normalizedStatus = "confirmado"; // Usar português para consistência
    }

    // Criar o agendamento
    const newAppointment = {
      service_id: appointmentData.serviceId,
      service_name: appointmentData.serviceName,
      date: appointmentData.date,
      time: appointmentData.time,
      name: appointmentData.name,
      phone: appointmentData.phone,
      notes: appointmentData.notes || "",
      status: normalizedStatus, // Status normalizado
      duration: duration,
    };

    console.log(
      `🔍 [POST /api/appointments] Status normalizado: "${appointmentData.status}" → "${normalizedStatus}"`
    );

    // VERIFICAÇÃO FINAL ANTES DE INSERIR (double-check para evitar race conditions)
    // Esta verificação é feita imediatamente antes da inserção para garantir que
    // nenhum outro agendamento foi criado entre a primeira verificação e agora
    console.log(
      "🔍 [POST /api/appointments] Verificação final antes de inserir..."
    );
    const finalCheck = await isTimeAvailable(
      appointmentData.date,
      appointmentData.time,
      duration
    );

    if (!finalCheck) {
      console.log(
        "❌ [POST /api/appointments] Horário ficou indisponível entre verificações - BLOQUEANDO"
      );
      return res.status(409).json({
        error:
          "Este horário foi ocupado enquanto você preenchia o formulário. Escolha outro horário.",
        mobile_friendly: true,
        conflict: true,
        retry: true,
      });
    }

    console.log(
      "💾 [POST /api/appointments] Tentando inserir agendamento no banco:",
      newAppointment
    );

    let savedAppointment;

    if (useSQLiteFallback && useSQLiteFallback()) {
      // Caminho SQLite: insert direto (sem transação)
      try {
        savedAppointment = await insert("appointments", newAppointment);
        console.log(
          "✅ [POST /api/appointments] Agendamento inserido (SQLite):",
          savedAppointment?.id
        );
      } catch (sqliteInsertErr) {
        console.error(
          "❌ [POST /api/appointments] Erro ao inserir no SQLite:",
          sqliteInsertErr.message
        );
        console.error("❌ Stack:", sqliteInsertErr.stack);
        throw sqliteInsertErr;
      }
    } else {
      // USAR TRANSAÇÃO COM LOCK (PostgreSQL)
      const client = await getConnection();

      try {
        // Iniciar transação
        await client.query("BEGIN");

        // Fazer lock na tabela para este horário específico
        // Isso garante que nenhum outro processo possa inserir no mesmo horário simultaneamente
        await client.query(
          `SELECT * FROM appointments 
         WHERE date = $1::date AND time = $2::time 
         AND (${STATUS_OCCUPIES_SLOT})
         FOR UPDATE`,
          [appointmentData.date, appointmentData.time]
        );

        // Verificação final DENTRO da transação (após o lock)
        const conflictCheck = await client.query(
          `
         SELECT id, time, duration, name, status, date 
         FROM appointments 
         WHERE date = $1::date 
         AND (${STATUS_OCCUPIES_SLOT})
         AND (
           time::time = $3::time
           OR
           (time::time < $2::time AND (time + (COALESCE(duration, 120) || ' minutes')::interval)::time > $3::time)
         )
       `,
          [
            appointmentData.date,
            addMinutes(appointmentData.time, duration),
            appointmentData.time,
          ]
        );

        const finalCheckInTransaction = conflictCheck.rows.length === 0;

        if (!finalCheckInTransaction) {
          await client.query("ROLLBACK");
          client.release();
          console.log(
            "❌ [POST /api/appointments] Horário ficou indisponível durante transação - BLOQUEANDO"
          );
          return res.status(409).json({
            error:
              "Este horário foi ocupado enquanto você preenchia o formulário. Escolha outro horário.",
            mobile_friendly: true,
            conflict: true,
            retry: true,
          });
        }

        // Inserir agendamento dentro da transação
        const keys = Object.keys(newAppointment);
        const values = Object.values(newAppointment);
        const placeholders = keys.map((_, index) => `$${index + 1}`).join(", ");
        const insertQuery = `INSERT INTO appointments (${keys.join(
          ", "
        )}) VALUES (${placeholders}) RETURNING *`;

        const insertResult = await client.query(insertQuery, values);
        savedAppointment = insertResult.rows[0];

        // Commit da transação
        await client.query("COMMIT");
        console.log(
          "✅ [POST /api/appointments] Agendamento inserido com sucesso (transação commitada):",
          savedAppointment
        );
      } catch (insertError) {
        // Rollback da transação em caso de erro
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error(
            "⚠️ [POST /api/appointments] Erro ao fazer rollback:",
            rollbackError
          );
        }

        console.error(
          "❌ [POST /api/appointments] Erro ao inserir agendamento:",
          insertError
        );
        console.error(
          "❌ [POST /api/appointments] Stack trace:",
          insertError.stack
        );
        console.error(
          "❌ [POST /api/appointments] Código do erro:",
          insertError.code
        );

        // Se for erro de constraint única (23505), significa que o índice único bloqueou
        if (insertError.code === "23505") {
          console.error(
            "❌ [POST /api/appointments] VIOLAÇÃO DE CONSTRAINT ÚNICA - Horário já ocupado!"
          );
          console.error(
            "❌ [POST /api/appointments] Detalhes:",
            insertError.detail
          );

          // Buscar o agendamento que está causando o conflito
          try {
            const conflictingCheck = await query(
              `SELECT id, name, status, date, time, service_name
             FROM appointments 
             WHERE date = $1::date AND time = $2::time 
             AND (${STATUS_OCCUPIES_SLOT})
             ORDER BY id DESC
             LIMIT 1`,
              [appointmentData.date, appointmentData.time]
            );

            if (conflictingCheck.rows.length > 0) {
              const conflict = conflictingCheck.rows[0];
              console.log(
                "📋 [POST /api/appointments] Agendamento conflitante encontrado:",
                conflict
              );
              return res.status(409).json({
                error:
                  "Este horário já está ocupado por um agendamento confirmado. Escolha outro horário.",
                mobile_friendly: true,
                retry: false,
                conflict: true,
                conflicting_appointment: {
                  id: conflict.id,
                  name: conflict.name,
                  service: conflict.service_name,
                  time: conflict.time,
                },
              });
            }
          } catch (checkError) {
            console.error(
              "⚠️ [POST /api/appointments] Erro ao verificar conflito:",
              checkError
            );
          }

          client.release();
          return res.status(409).json({
            error: "Este horário já está ocupado. Escolha outro horário.",
            mobile_friendly: true,
            retry: false,
            conflict: true,
          });
        }

        // Para outros erros, liberar cliente e lançar normalmente
        client.release();
        throw insertError;
      } finally {
        // Garantir que o cliente seja liberado mesmo se houver erro
        if (client && !client._ending) {
          try {
            client.release();
          } catch (releaseError) {
            console.error(
              "⚠️ [POST /api/appointments] Erro ao liberar cliente:",
              releaseError
            );
          }
        }
      }
    }

    // Sincronizar cliente
    try {
      console.log("👥 Sincronizando cliente...");
      await syncClientFromAppointment(savedAppointment);
      console.log("✅ Cliente sincronizado com sucesso");
    } catch (syncError) {
      console.error("⚠️ Erro ao sincronizar cliente (não crítico):", syncError);
      // Não lançar erro - o agendamento já foi criado
    }

    // Normalizar data para YYYY-MM-DD (PostgreSQL pode retornar Date ou string)
    let appointmentDate = appointmentData.date;
    if (savedAppointment.date != null) {
      const d = savedAppointment.date;
      if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) {
        appointmentDate = d.split("T")[0];
      } else if (d instanceof Date && !isNaN(d.getTime())) {
        appointmentDate = `${d.getFullYear()}-${String(
          d.getMonth() + 1
        ).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      } else {
        appointmentDate = String(d).split("T")[0] || appointmentData.date;
      }
    }
    let whatsappReminder = { url: null, message: "" };
    let whatsappClient = { url: null, message: "" };

    try {
      const clientReminder = generateClientWhatsAppReminder({
        ...savedAppointment,
        date: appointmentDate,
        service_name:
          savedAppointment.service_name || appointmentData.serviceName,
      });
      whatsappClient = {
        url: clientReminder.url,
        message: "Envie a confirmação ao cliente (disponível no painel admin).",
      };

      const ownerNotification = generateOwnerWhatsAppNotification({
        ...savedAppointment,
        date: appointmentDate,
        service_name:
          savedAppointment.service_name || appointmentData.serviceName,
        name: savedAppointment.name || appointmentData.name,
        phone: savedAppointment.phone || appointmentData.phone,
        notes: savedAppointment.notes || appointmentData.notes,
      });
      whatsappReminder = {
        url: ownerNotification.url,
        message:
          "Envie esta confirmação para a empreendedora (Izabela) via WhatsApp.",
      };
      console.log(
        `📱 WhatsApp empreendedora: ${ownerNotification.phone}, cliente: ${clientReminder.phone}`
      );
    } catch (whatsappErr) {
      console.error(
        "⚠️ [POST /api/appointments] Erro ao gerar URLs WhatsApp (não crítico):",
        whatsappErr.message
      );
    }

    console.log(`✅ Agendamento criado com ID: ${savedAppointment.id}`);

    res.status(201).json({
      success: true,
      message: "Agendamento criado com sucesso!",
      mobile_friendly: true,
      appointment: savedAppointment,
      next_step: "WhatsApp abrirá para enviar a confirmação à empreendedora",
      whatsapp_reminder: whatsappReminder,
      whatsapp_client: whatsappClient,
    });
  } catch (error) {
    console.error(
      "❌ [POST /api/appointments] Erro ao criar agendamento:",
      error
    );
    console.error(
      "❌ [POST /api/appointments] Stack trace completo:",
      error.stack
    );
    console.error(
      "❌ [POST /api/appointments] Tipo do erro:",
      error.constructor.name
    );
    console.error("❌ [POST /api/appointments] Código do erro:", error.code);
    console.error(
      "❌ [POST /api/appointments] Mensagem do erro:",
      error.message
    );

    // Se o erro já foi tratado no insert (23505), não tratar novamente
    if (
      error.message &&
      error.message.includes("Erro ao inserir agendamento")
    ) {
      // O erro já foi tratado no bloco try/catch do insert
      return; // A resposta já foi enviada
    }

    if (error.code === "23503") {
      // Violação de foreign key (service_id inválido)
      console.error("❌ [POST /api/appointments] Erro: service_id inválido!");
      return res.status(400).json({
        error: "Serviço inválido. Recarregue a página e tente novamente.",
        mobile_friendly: true,
        retry: false,
      });
    }

    // Erro de conexão ou qualquer falha de banco → tentar salvar no SQLite antes de devolver erro
    const isDbError =
      error.code === "ECONNREFUSED" ||
      error.code === "28P01" ||
      error.code === "ENOTFOUND" ||
      (error.message &&
        (error.message.includes("autenticação") ||
          error.message.includes("senha") ||
          error.message.includes("connection") ||
          error.message.includes("connect")));

    if (isDbError) {
      console.log("🔄 [POST] Tentando salvar no SQLite como fallback...");
      try {
        const sqlite = require("../config/database-sqlite");
        await sqlite.initDatabase();
        const normalizedStatus =
          (appointmentData.status || "confirmado").toLowerCase().trim() ===
          "confirmed"
            ? "confirmado"
            : (appointmentData.status || "confirmado").toLowerCase().trim();
        const newAppointment = {
          service_id: appointmentData.serviceId,
          service_name: appointmentData.serviceName,
          date: appointmentData.date,
          time: normalizeTime(appointmentData.time),
          name: appointmentData.name,
          phone: appointmentData.phone,
          notes: appointmentData.notes || "",
          status: normalizedStatus,
          duration: appointmentData.duration || 120,
        };
        const savedAppointment = await sqlite.insert(
          "appointments",
          newAppointment
        );
        const appointmentDate = savedAppointment.date || appointmentData.date;
        let whatsappReminder = { url: null, message: "" };
        try {
          const ownerNotification = generateOwnerWhatsAppNotification({
            ...savedAppointment,
            date: appointmentDate,
            service_name:
              savedAppointment.service_name || appointmentData.serviceName,
            name: savedAppointment.name || appointmentData.name,
            phone: savedAppointment.phone || appointmentData.phone,
            notes: savedAppointment.notes || appointmentData.notes,
          });
          whatsappReminder = {
            url: ownerNotification.url,
            message:
              "Envie esta confirmação para a empreendedora (Izabela) via WhatsApp.",
          };
        } catch (e) {
          console.warn("⚠️ WhatsApp URL (fallback):", e.message);
        }
        console.log(
          "✅ [POST] Agendamento salvo no SQLite (fallback):",
          savedAppointment?.id
        );
        return res.status(201).json({
          success: true,
          message: "Agendamento criado com sucesso!",
          mobile_friendly: true,
          appointment: savedAppointment,
          next_step:
            "WhatsApp abrirá para enviar a confirmação à empreendedora",
          whatsapp_reminder: whatsappReminder,
          whatsapp_client: { url: null, message: "" },
        });
      } catch (sqliteErr) {
        console.error(
          "❌ [POST] Fallback SQLite também falhou:",
          sqliteErr.message
        );
      }
    }

    // Incluir mensagem real para diagnóstico (frontend pode exibir)
    const detailMsg =
      error.message || (error.code ? `Código: ${error.code}` : "");
    res.status(500).json({
      error: "Erro temporário - tente novamente",
      mobile_friendly: true,
      retry: true,
      details: detailMsg,
      code: error.code || undefined,
    });
  }
});

// PATCH /api/appointments/:id - Atualizar agendamento
router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    console.log(`📝 Atualizando agendamento ID: ${id}`);

    const updatedAppointment = await update("appointments", updates, {
      id: parseInt(id),
    });

    if (!updatedAppointment) {
      return res.status(404).json({
        error: "Agendamento não encontrado",
      });
    }

    console.log(`✅ Agendamento ${id} atualizado`);
    res.json({
      success: true,
      message: "Agendamento atualizado com sucesso",
      appointment: updatedAppointment,
    });
  } catch (error) {
    console.error("❌ Erro ao atualizar agendamento:", error);
    res.status(500).json({
      error: "Erro ao atualizar agendamento",
      message: error.message,
    });
  }
});

// DELETE /api/appointments/:id - Deletar agendamento
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    console.log(`🗑️ Deletando agendamento ID: ${id}`);

    const deletedAppointment = await deleteRecord("appointments", {
      id: parseInt(id),
    });

    if (!deletedAppointment) {
      return res.status(404).json({
        error: "Agendamento não encontrado",
      });
    }

    console.log(`✅ Agendamento ${id} deletado`);
    res.json({
      success: true,
      message: "Agendamento excluído com sucesso",
      deleted: deletedAppointment,
    });
  } catch (error) {
    console.error("❌ Erro ao deletar agendamento:", error);
    res.status(500).json({
      error: "Erro ao excluir agendamento",
      message: error.message,
    });
  }
});

// GET /api/appointments/debug/:date - Debug: Listar todos os agendamentos de uma data
router.get("/debug/:date", async (req, res) => {
  try {
    const { date } = req.params;
    console.log(`🔍 DEBUG: Buscando todos os agendamentos da data ${date}`);

    const allAppointments = await query(
      `SELECT id, time, duration, name, status, date, service_id, service_name
       FROM appointments 
       WHERE date = $1::date 
       ORDER BY time ASC`,
      [date]
    );

    console.log(
      `📋 Total de agendamentos encontrados: ${allAppointments.rows.length}`
    );

    res.json({
      date: date,
      total: allAppointments.rows.length,
      appointments: allAppointments.rows,
      active: allAppointments.rows.filter((a) => {
        const status = String(a.status || "")
          .toLowerCase()
          .trim();
        return !["cancelled", "cancelado", "cancel"].includes(status);
      }),
      cancelled: allAppointments.rows.filter((a) => {
        const status = String(a.status || "")
          .toLowerCase()
          .trim();
        return ["cancelled", "cancelado", "cancel"].includes(status);
      }),
    });
  } catch (error) {
    console.error("❌ Erro ao buscar agendamentos para debug:", error);
    res.status(500).json({
      error: "Erro ao buscar agendamentos",
      message: error.message,
    });
  }
});

// GET /api/appointments/availability/:date - Verificar disponibilidade
router.get("/availability/:date", async (req, res) => {
  try {
    const { date } = req.params;
    const serviceDuration = parseInt(req.query.duration) || 60;

    console.log(
      `🔍 Verificando disponibilidade para ${date}, duração: ${serviceDuration}min`
    );

    // Gerar todos os horários possíveis
    const allSlots = await generateTimeSlots(date, serviceDuration);

    // Verificar quais estão disponíveis
    const availableSlots = [];
    for (const slot of allSlots) {
      const available = await isTimeAvailable(date, slot, serviceDuration);
      if (available) {
        availableSlots.push(slot);
      }
    }

    console.log(
      `✅ ${availableSlots.length}/${allSlots.length} horários disponíveis`
    );

    res.json({
      date: date,
      allSlots: allSlots,
      availableSlots: availableSlots,
      totalSlots: allSlots.length,
      availableCount: availableSlots.length,
    });
  } catch (error) {
    console.error("❌ Erro ao verificar disponibilidade:", error);
    res.status(500).json({
      error: "Erro ao verificar disponibilidade",
      message: error.message,
    });
  }
});

// Função auxiliar para sincronizar cliente
const syncClientFromAppointment = async (appointment) => {
  try {
    console.log(`🔄 Sincronizando cliente: ${appointment.name}`);

    // Verificar se cliente já existe
    const existingClient = await findOne("clients", {
      phone: appointment.phone,
    });

    if (existingClient) {
      // Atualizar cliente existente
      await update(
        "clients",
        {
          name: appointment.name,
          last_appointment: appointment.date,
          last_service: appointment.service_name,
          appointment_count: existingClient.appointment_count + 1,
        },
        { phone: appointment.phone }
      );

      console.log(`✅ Cliente atualizado: ${appointment.name}`);
    } else {
      // Criar novo cliente
      await insert("clients", {
        name: appointment.name,
        phone: appointment.phone,
        appointment_count: 1,
        first_appointment: appointment.date,
        last_appointment: appointment.date,
        last_service: appointment.service_name,
      });

      console.log(`✅ Novo cliente criado: ${appointment.name}`);
    }
  } catch (error) {
    console.error(`❌ Erro ao sincronizar cliente:`, error);
    // Não lançar erro para não afetar o agendamento
  }
};

module.exports = router;

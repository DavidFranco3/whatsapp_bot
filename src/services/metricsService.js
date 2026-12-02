export class MetricsService {
  constructor({ logService, queueStore, whatsappManager, optOutService, projectService }) {
    this.logService = logService;
    this.queueStore = queueStore;
    this.whatsappManager = whatsappManager;
    this.optOutService = optOutService;
    this.projectService = projectService;
  }

  async getSummary({ projectId = null } = {}) {
    const [allLogs, queueCounts, optOuts, projects] = await Promise.all([
      this.logService.getAllLogs(),
      this.queueStore.countAll(),
      this.optOutService.list({ projectId }),
      this.projectService.list(),
    ]);

    const filteredLogs = projectId ? allLogs.filter((l) => l.projectId === projectId) : allLogs;

    const now = new Date();
    const todayPrefix = now.toISOString().slice(0, 10);
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    const today = { sent: 0, delivered: 0, read: 0, failed: 0, scheduled: 0, cancelled: 0 };
    const last7Days = { sent: 0, delivered: 0, read: 0, failed: 0 };
    const byProject = {};

    for (const log of filteredLogs) {
      const createdMs = new Date(log.createdAt).getTime();
      const isToday = String(log.createdAt || '').startsWith(todayPrefix);
      const is7d = createdMs >= sevenDaysAgo;

      if (!byProject[log.projectId]) {
        byProject[log.projectId] = { projectId: log.projectId, sentToday: 0, failedToday: 0, total7d: 0 };
      }

      if (isToday) {
        if (log.status === 'sent') {
          today.sent += 1;
          byProject[log.projectId].sentToday += 1;
          if ((log.ack ?? 0) >= 2) today.delivered += 1;
          if ((log.ack ?? 0) >= 3) today.read += 1;
        } else if (log.status === 'failed') {
          today.failed += 1;
          byProject[log.projectId].failedToday += 1;
        } else if (log.status === 'scheduled') {
          today.scheduled += 1;
        } else if (log.status === 'cancelled') {
          today.cancelled += 1;
        }
      }

      if (is7d) {
        if (log.status === 'sent') {
          last7Days.sent += 1;
          byProject[log.projectId].total7d += 1;
          if ((log.ack ?? 0) >= 2) last7Days.delivered += 1;
          if ((log.ack ?? 0) >= 3) last7Days.read += 1;
        } else if (log.status === 'failed') {
          last7Days.failed += 1;
        }
      }
    }

    const sessions = await Promise.all(
      this.whatsappManager.listSessions().map(async (s) => ({
        sessionId: s.sessionId,
        label: s.label,
        connected: s.connected,
        status: s.status,
        sentToday: await this.logService.getDailySessionCount(s.sessionId),
        dailyLimit: s.dailyLimit ?? 0,
        queueSize: await this.queueStore.countBySession(s.sessionId),
      }))
    );

    const projectNameMap = Object.fromEntries(projects.map((p) => [p.slug, p.name]));
    const byProjectList = Object.values(byProject)
      .map((row) => ({ ...row, name: projectNameMap[row.projectId] || row.projectId }))
      .sort((a, b) => b.sentToday - a.sentToday || b.total7d - a.total7d);

    return {
      generatedAt: now.toISOString(),
      today,
      last7Days,
      queue: queueCounts,
      optOutsCount: optOuts.length,
      byProject: byProjectList,
      sessions,
    };
  }
}

import newrelic from 'newrelic';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';

/**
 * Attach SQL queries to the current New Relic transaction.
 */
Event.on('db:query', (query) => {
  try {
    const transaction = newrelic.getTransaction();
    if (!transaction || !Utils.isProduction()) {
      return;
    }

    const eventData = {
      query: query.sql,
      bindings: JSON.stringify(query.bindings),
    } as { query: string; bindings: string; duration?: number };

    if (query.duration?.length && query.duration.length > 0) {
      eventData.duration = query.duration[0];
    }

    if (eventData.duration && eventData.duration > 2000) {
      // Attach query to transaction for debugging
      newrelic.addCustomAttribute('sql_query', query.sql);
      newrelic.addCustomAttribute('sql_bindings', JSON.stringify(query.bindings));
      newrelic.addCustomAttribute('sql_duration', eventData.duration);
    }

    newrelic.recordCustomEvent('SQLQuery', eventData);
  } catch (e) {}
});

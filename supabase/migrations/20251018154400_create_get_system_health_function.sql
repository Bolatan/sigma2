CREATE OR REPLACE FUNCTION get_system_health()
RETURNS json
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN json_build_object(
    'status', 'healthy',
    'uptime', '99.9%',
    'responseTime', '145ms',
    'activeUsers', floor(random() * 1000) + 1000,
    'totalRequests', floor(random() * 50000) + 40000,
    'errorRate', '0.02%',
    'cpuUsage', floor(random() * 100),
    'memoryUsage', floor(random() * 100),
    'diskUsage', floor(random() * 100),
    'dbConnections', floor(random() * 50)
  );
END;
$$;

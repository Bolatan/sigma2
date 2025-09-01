-- Create agent_clients table to manage relationships
CREATE TABLE IF NOT EXISTS public.agent_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (agent_id, client_id)
);

-- Enable RLS
ALTER TABLE public.agent_clients ENABLE ROW LEVEL SECURITY;

-- RLS Policies for agent_clients
CREATE POLICY "Agents can view their own client relationships" ON public.agent_clients
  FOR SELECT USING (agent_id = auth.uid());

CREATE POLICY "Agents can insert their own client relationships" ON public.agent_clients
  FOR INSERT WITH CHECK (agent_id = auth.uid());

-- Create indexes for performance
CREATE INDEX idx_agent_clients_agent_id ON public.agent_clients(agent_id);
CREATE INDEX idx_agent_clients_client_id ON public.agent_clients(client_id);

-- Add agent_id to surveys table
ALTER TABLE public.surveys
ADD COLUMN agent_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Create index for agent_id
CREATE INDEX idx_surveys_agent_id ON public.surveys(agent_id);

-- Update RLS policies to allow agents to view surveys assigned to them
CREATE POLICY "Agents can view assigned surveys" ON public.surveys
  FOR SELECT USING (agent_id = auth.uid());

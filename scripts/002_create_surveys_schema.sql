-- Create enum for question types
CREATE TYPE question_type AS ENUM (
  'multiple_choice',
  'single_choice',
  'text_short',
  'text_long',
  'rating_scale',
  'yes_no',
  'email',
  'number',
  'date',
  'matrix'
);

-- Create enum for survey status
CREATE TYPE survey_status AS ENUM ('draft', 'active', 'paused', 'completed');

-- Create surveys table
CREATE TABLE IF NOT EXISTS public.surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status survey_status NOT NULL DEFAULT 'draft',
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  published_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Create questions table
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES public.surveys(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type question_type NOT NULL,
  options JSONB DEFAULT '[]',
  settings JSONB DEFAULT '{}',
  required BOOLEAN DEFAULT false,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create survey responses table
CREATE TABLE IF NOT EXISTS public.survey_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES public.surveys(id) ON DELETE CASCADE,
  respondent_email TEXT,
  respondent_data JSONB DEFAULT '{}',
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  ip_address INET,
  user_agent TEXT
);

-- Create question responses table
CREATE TABLE IF NOT EXISTS public.question_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_response_id UUID NOT NULL REFERENCES public.survey_responses(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  answer_text TEXT,
  answer_data JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for surveys
CREATE POLICY "Users can view their own surveys" ON public.surveys
  FOR SELECT USING (created_by = auth.uid());

CREATE POLICY "Users can create surveys" ON public.surveys
  FOR INSERT WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own surveys" ON public.surveys
  FOR UPDATE USING (created_by = auth.uid());

CREATE POLICY "Users can delete their own surveys" ON public.surveys
  FOR DELETE USING (created_by = auth.uid());

-- Clients can view surveys assigned to them
CREATE POLICY "Clients can view assigned surveys" ON public.surveys
  FOR SELECT USING (client_id = auth.uid());

-- Admins can view all surveys
CREATE POLICY "Admins can view all surveys" ON public.surveys
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for questions
CREATE POLICY "Users can manage questions for their surveys" ON public.questions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.surveys 
      WHERE id = questions.survey_id AND created_by = auth.uid()
    )
  );

-- Admins can manage all questions
CREATE POLICY "Admins can manage all questions" ON public.questions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for survey responses (public can insert, creators can view)
CREATE POLICY "Anyone can submit survey responses" ON public.survey_responses
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Survey creators can view responses" ON public.survey_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.surveys 
      WHERE id = survey_responses.survey_id AND created_by = auth.uid()
    )
  );

-- RLS Policies for question responses
CREATE POLICY "Anyone can submit question responses" ON public.question_responses
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Survey creators can view question responses" ON public.question_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.surveys s
      JOIN public.survey_responses sr ON s.id = sr.survey_id
      WHERE sr.id = question_responses.survey_response_id AND s.created_by = auth.uid()
    )
  );

-- Create indexes for better performance
CREATE INDEX idx_surveys_created_by ON public.surveys(created_by);
CREATE INDEX idx_surveys_client_id ON public.surveys(client_id);
CREATE INDEX idx_surveys_status ON public.surveys(status);
CREATE INDEX idx_questions_survey_id ON public.questions(survey_id);
CREATE INDEX idx_questions_order ON public.questions(survey_id, order_index);
CREATE INDEX idx_survey_responses_survey_id ON public.survey_responses(survey_id);
CREATE INDEX idx_question_responses_survey_response_id ON public.question_responses(survey_response_id);
CREATE INDEX idx_question_responses_question_id ON public.question_responses(question_id);

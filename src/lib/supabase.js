import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://lbcvtqmnogxcmkskfvnb.supabase.co';
const supabaseKey = 'sb_publishable_VhlVIGs8ceJfE-oqAHXQyw_Bhz6wIww';

export const supabase = createClient(supabaseUrl, supabaseKey);

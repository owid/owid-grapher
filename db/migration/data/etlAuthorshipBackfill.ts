// Rows for BackfillEtlAuthorship1796752131474, inferred from ETL deploy history
// and owid/etl's git history. See the migration for how.

// [dataset id, user id, time of the push (UTC)]: credits the push to both
// dataEditedByUserId and metadataEditedByUserId where their time matches
export const DATASET_EDITORS: [number, number, string][] = [
    [5743, 59, "2026-10-19 20:05:56"], // un/2022-07-11/un_wpp
    [5786, 59, "2026-10-19 20:01:37"], // andrew/2019-12-03/co2_mitigation_curves_1p5celsius
    [5787, 59, "2026-10-19 20:01:35"], // andrew/2019-12-03/co2_mitigation_curves_2celsius
    [5801, 59, "2026-10-19 20:03:16"], // ihme_gbd/2020-12-19/child_mortality
    [5822, 59, "2026-10-19 20:04:13"], // postnatal_care/2022-09-19/postnatal_care
    [5862, 59, "2026-10-19 19:10:20"], // fasttrack/2022-11-01/lighting_efficiency_uk
    [5891, 59, "2026-10-19 19:46:32"], // dummy/2020-01-01/dummy
    [5897, 59, "2026-10-19 19:10:10"], // fasttrack/2022-11-29/ai_index
    [5905, 59, "2026-10-19 19:10:33"], // fasttrack/latest/biosafety_level_4_facilities
    [5916, 59, "2026-10-19 20:04:01"], // technology/2023-03-09/microprocessor_trend
    [5923, 59, "2026-10-19 19:45:11"], // technology/2023-03-16/hcctad
    [5925, 59, "2026-10-19 20:48:07"], // unep/2023-03-17/consumption_controlled_substances
    [5931, 59, "2026-10-19 19:09:45"], // fasttrack/latest/evs_per_charger
    [5960, 59, "2026-10-19 19:10:02"], // fasttrack/latest/who_standard_pop
    [5961, 59, "2026-10-19 19:44:58"], // who/2023-04-03/flu_vaccine_policy
    [5963, 59, "2026-10-19 20:41:32"], // demography/2023-03-31/population
    [5965, 59, "2026-10-19 19:46:01"], // who/2023-04-03/flu_elderly
    [5968, 59, "2026-10-19 19:10:02"], // fasttrack/latest/pip__gini_vs_wid__top_1pc_share__pretax__1993_to_2015
    [5969, 59, "2026-10-19 19:10:19"], // fasttrack/latest/compare_wid_and_pip_inequality_data_1980_vs_2018__joe_temp
    [5970, 59, "2026-10-19 19:10:03"], // fasttrack/latest/compare_wid_and_pip_inequality_data_1993_vs_2015__joe_temp
    [5973, 59, "2026-10-19 19:09:50"], // fasttrack/latest/compare_wid_and_pip_change_in_inequality_1993_vs_2015__joe_temp
    [5978, 59, "2026-10-19 20:28:40"], // health/2023-04-19/wgm_mental_health
    [5979, 59, "2026-10-19 20:27:41"], // health/2023-04-26/wgm_2018
    [5980, 59, "2026-05-19 13:35:53"], // lgbt_rights/2023-04-27/lgbti_policy_index
    [5991, 59, "2026-10-19 19:09:56"], // fasttrack/latest/quantum_processors_over_time
    [5995, 59, "2026-10-19 19:09:50"], // fasttrack/2023-05-03/apms_2014
    [5996, 59, "2026-10-19 19:47:03"], // oecd/2023-05-01/health_pharma_market
    [5999, 59, "2026-10-19 19:09:54"], // fasttrack/latest/baxter_2013_gbd_adult_coverage
    [6000, 59, "2026-10-19 19:09:57"], // fasttrack/latest/gbd_2019_mental_health_country_coverage
    [6001, 59, "2026-10-19 19:10:34"], // fasttrack/latest/owid_upload_gini_compare_1993
    [6003, 59, "2026-10-19 19:10:26"], // fasttrack/latest/owid_upload_top1_percent_compare_1993
    [6004, 59, "2026-10-19 19:10:37"], // fasttrack/latest/owid_upload_gini_compare_1980
    [6005, 59, "2026-10-19 19:10:06"], // fasttrack/latest/owid_upload_top1_percent_compare_1980
    [6006, 59, "2026-10-19 19:10:16"], // fasttrack/latest/treatment_gap_anxiety_disorders_world_mental_health_surveys
    [6008, 59, "2026-10-19 20:03:41"], // health/2023-05-04/global_wellbeing
    [6012, 59, "2026-10-19 20:01:38"], // research_development/2023-05-25/us_patents
    [6022, 59, "2026-10-19 19:10:30"], // fasttrack/latest/lead_paint_regulation_who
    [6024, 59, "2026-10-19 19:10:18"], // fasttrack/latest/whm_treatment_gap_anxiety_disorders
    [6031, 79, "2026-11-23 23:18:02"], // who/2023-06-01/cholera
    [6038, 59, "2026-10-19 19:28:24"], // papers/2023-06-07/commodity_prices
    [6068, 59, "2026-10-19 20:03:20"], // excess_mortality/latest/excess_mortality_economist
    [6073, 59, "2026-10-19 20:06:07"], // unicef/2023-06-16/diarrhea
    [6078, 59, "2026-10-19 19:10:27"], // fasttrack/2023-06-19/world_population_comparison
    [6108, 59, "2026-10-19 20:48:06"], // demography/2023-07-03/world_population_comparison
    [6114, 62, "2026-06-19 16:37:12"], // wvs/2023-06-25/longitudinal_wvs
    [6123, 59, "2026-10-19 19:46:13"], // who/2023-07-13/autopsy
    [6144, 59, "2026-10-19 20:02:29"], // covid/latest/vaccinations_us
    [6156, 58, "2026-12-07 09:22:37"], // terrorism/2023-07-20/global_terrorism_database
    [6158, 59, "2026-10-19 19:10:05"], // fasttrack/latest/pain_hours_hen_systems
    [6163, 59, "2026-10-19 19:09:43"], // fasttrack/latest/antimicrobial_usage_livestock
    [6171, 59, "2026-04-10 21:01:04"], // animal_welfare/2023-08-03/share_of_cage_free_eggs
    [6173, 59, "2026-10-19 19:10:32"], // fasttrack/2023-08-07/pain_hours_days_hen_systems
    [6174, 59, "2026-10-19 19:10:23"], // fasttrack/2023-08-07/animal_lives_per_kilogram
    [6178, 59, "2026-10-19 20:48:03"], // un/2023-08-10/comtrade_pandemics
    [6181, 59, "2026-10-19 19:10:54"], // fasttrack/latest/historical_france_mortality_cause
    [6182, 59, "2026-10-19 19:09:47"], // fasttrack/latest/welfare_broiler_chickens
    [6184, 59, "2026-10-19 20:26:22"], // education/2023-08-14/oecd_education
    [6185, 59, "2026-10-19 20:03:57"], // education/2023-08-09/clio_infra_education
    [6193, 59, "2026-10-19 20:10:39"], // un/2023-08-16/un_sdg
    [6195, 59, "2026-10-19 20:48:35"], // education/2023-07-17/education_lee_lee
    [6196, 59, "2026-10-19 20:50:08"], // education/2023-07-17/education_barro_lee_projections
    [6206, 59, "2026-10-19 19:10:35"], // fasttrack/latest/smallpox_cases
    [6207, 59, "2026-10-19 19:09:48"], // fasttrack/latest/transport_co2_emissions_modes
    [6209, 59, "2026-10-19 19:33:06"], // biodiversity/2022/living_planet_index
    [6210, 59, "2026-04-10 20:07:36"], // animal_welfare/2023-09-01/chick_culling_laws
    [6211, 59, "2026-10-19 19:10:01"], // fasttrack/latest/democracy_freedom_house
    [6213, 59, "2026-10-19 19:10:24"], // fasttrack/latest/global_maternal_offspring_loss
    [6218, 59, "2026-10-19 19:10:17"], // fasttrack/latest/under_five_mortality_lmics
    [6221, 62, "2026-11-10 10:30:00"], // war/2023-09-21/mars
    [6222, 62, "2026-11-10 10:29:59"], // war/2023-09-21/cow
    [6223, 79, "2026-11-23 23:16:10"], // war/2023-09-21/prio_v31
    [6224, 62, "2026-11-10 10:29:56"], // war/2023-09-21/brecke
    [6225, 62, "2026-11-10 10:29:58"], // war/2023-09-21/cow_mid
    [6226, 62, "2026-11-10 10:29:55"], // war/2023-09-21/mie
    [6228, 59, "2026-10-19 20:05:21"], // ilostat/2023-09-19/employment
    [6230, 59, "2026-10-19 20:03:47"], // ilostat/2023-09-19/unemployment
    [6232, 79, "2026-11-23 23:18:07"], // gapminder/2023-09-22/total_fertility_rate
    [6236, 59, "2026-10-19 19:47:05"], // oecd/2023-09-21/plastic_use_application
    [6238, 59, "2026-10-19 19:47:42"], // oecd/2023-09-21/plastic_waste_2019
    [6239, 59, "2026-10-19 19:47:47"], // oecd/2023-09-21/plastic_use_polymer
    [6241, 59, "2026-10-19 20:07:22"], // oecd/2023-09-21/plastic_fate_regions_projections
    [6242, 59, "2026-10-19 20:02:31"], // oecd/2023-09-21/plastic_aquatic_leakage
    [6243, 59, "2026-10-19 19:47:10"], // oecd/2023-09-21/plastic_use_projections
    [6244, 59, "2026-10-19 20:05:41"], // oecd/2023-09-21/plastic_fate_regions
    [6245, 59, "2026-10-19 20:08:19"], // plastic_waste/2023-09-26/geyer_2017
    [6246, 59, "2026-10-19 19:47:09"], // oecd/2023-09-21/plastic_emissions
    [6247, 59, "2026-10-19 19:47:29"], // ahdi/2023-09-08/augmented_hdi
    [6252, 62, "2026-11-10 10:29:49"], // countries/2023-09-29/cow_ssm
    [6253, 62, "2026-11-10 10:29:50"], // countries/2023-10-01/isd
    [6255, 59, "2026-10-19 19:35:25"], // agriculture/2023-10-04/share_of_agriculture_in_gdp
    [6256, 59, "2026-10-19 19:47:43"], // oecd/2023-09-21/plastic_waste_2019_by_polymer
    [6258, 62, "2026-11-10 14:43:42"], // harvard/2023-09-18/colonial_dates_dataset
    [6259, 59, "2026-10-19 19:10:11"], // fasttrack/2023-10-05/great_pacific_garbage_lebreton
    [6263, 72, "2025-10-07 11:14:05"], // un/2023-10-09/plastic_waste
    [6265, 59, "2026-10-19 20:01:33"], // statins/2023-10-05/bmj_2022
    [6266, 59, "2026-10-19 20:04:16"], // statins/2023-10-05/lancet_2022
    [6267, 59, "2026-06-03 09:26:28"], // emissions/2023-10-10/net_zero_tracker
    [6269, 59, "2026-10-19 20:05:58"], // oecd/2023-10-11/life_expectancy_birth
    [6271, 52, "2026-07-30 01:04:29"], // cardiovascular_diseases/2023-10-10/esc
    [6273, 52, "2026-07-30 01:52:28"], // who/2023-10-13/medical_devices_atlas
    [6275, 59, "2026-10-19 20:48:05"], // state_capacity/2023-10-19/state_capacity_dataset
    [6290, 59, "2026-10-12 18:29:15"], // cardiovascular_diseases/2023-11-01/deaths_from_cardiovascular_diseases_vs_other
    [6291, 59, "2026-10-19 20:03:22"], // emissions/2023-11-06/global_warming_potential_factors
    [6292, 59, "2026-10-19 20:03:42"], // demography/2023-11-08/le_sex_gap_age_contribution
    [6293, 59, "2026-10-19 20:04:39"], // demography/2023-11-08/modal_age_death
    [6295, 59, "2026-10-19 20:07:10"], // papers/2023-11-21/snakebite
    [6296, 62, "2026-12-01 11:31:34"], // state_capacity/2023-11-20/information_capacity_dataset
    [6297, 59, "2026-06-03 08:53:56"], // wb/2023-11-21/worldwide_bureaucracy_indicators
    [6301, 59, "2026-10-19 19:46:31"], // technology/2023-11-28/dna_sequencing
    [6303, 59, "2026-10-19 20:27:58"], // survey/2023-08-04/trust_surveys
    [6305, 59, "2026-10-19 19:10:28"], // fasttrack/latest/war_deaths_by_war_mars
    [6316, 59, "2026-10-19 19:31:32"], // iucn/2022-12-08/threatened_and_evaluated_species
    [6319, 59, "2026-10-19 20:02:33"], // oecd/2023-12-06/pisa
    [6320, 58, "2026-12-07 10:10:08"], // papers/2023-12-12/farmer_lafond_2016
    [6328, 59, "2026-10-19 19:29:56"], // gapminder/2019-05-25/fertility_rate
    [6338, 58, "2026-12-07 10:10:09"], // unep/2023-12-12/renewable_energy_investments
    [6341, 46, "2026-11-19 20:40:58"], // moatsos/2023-10-09/moatsos_historical_poverty
    [6345, 59, "2026-10-19 20:07:13"], // hyde/2024-01-02/all_indicators
    [6350, 62, "2026-11-06 16:40:32"], // war/2024-01-11/nuclear_weapons_proliferation
    [6360, 59, "2026-10-19 20:02:54"], // un/2024-01-17/urban_agglomerations_definition
    [6361, 59, "2026-06-03 08:55:05"], // un/2024-01-17/urban_agglomerations_largest_cities
    [6362, 59, "2026-06-03 09:50:25"], // un/2024-01-17/urbanization_urban_rural
    [6363, 59, "2026-06-03 08:54:48"], // un/2024-01-17/urban_agglomerations_size_class
    [6364, 59, "2026-06-03 08:54:23"], // un/2024-01-17/urban_agglomerations_300k
    [6370, 59, "2026-06-03 08:55:05"], // un/2024-01-17/urban_agglomerations_capitals
    [6371, 59, "2026-10-19 20:25:33"], // un/2024-01-17/urban_agglomerations_definition_count
    [6376, 59, "2026-10-19 19:09:52"], // fasttrack/latest/electric_cars_iea
    [6377, 59, "2026-10-19 19:33:49"], // artificial_intelligence/2024-02-05/chess
    [6380, 52, "2025-12-08 13:33:03"], // wash/2024-01-06/who
    [6381, 59, "2026-10-19 19:10:00"], // fasttrack/latest/hurricane_forecasts_nhc
    [6382, 59, "2026-10-19 19:10:36"], // fasttrack/latest/weather_spending_georgeson
    [6384, 59, "2026-06-03 09:28:32"], // un/2024-02-14/sdgs_urbanization
    [6386, 59, "2026-10-19 19:47:34"], // wash/2024-01-04/nutrients
    [6387, 59, "2026-06-03 09:24:33"], // wash/2024-02-15/bathing_water
    [6389, 59, "2026-10-19 19:10:03"], // fasttrack/latest/public_support_climate_andre
    [6390, 59, "2026-10-19 19:10:09"], // fasttrack/latest/public_support_climate_vlasceanu
    [6391, 59, "2026-10-19 19:10:29"], // fasttrack/latest/completeness_disaster_emdat
    [6394, 59, "2026-04-10 21:06:16"], // climate/2024-02-19/yearly_burned_area
    [6400, 62, "2026-06-19 18:24:57"], // climate/latest/weekly_wildfires
    [6401, 62, "2026-06-19 18:24:52"], // climate/latest/wildfires_by_year
    [6402, 62, "2026-06-19 18:24:54"], // climate/latest/wildfires_by_week
    [6409, 52, "2026-10-25 20:09:33"], // un/2024-03-14/un_wpp_most
    [6410, 59, "2026-10-19 19:10:21"], // fasttrack/latest/heat_deaths_zhao
    [6412, 59, "2026-10-19 19:10:01"], // fasttrack/latest/aviation_emissions_bergero
    [6414, 59, "2026-10-19 19:10:22"], // fasttrack/latest/aviation_emissions_lee_bergero_gcp
    [6415, 59, "2026-10-19 19:10:30"], // fasttrack/latest/agricultural_policies_wuepper
    [6416, 59, "2026-10-12 18:03:22"], // who/2024-03-24/self_inflicted_injuries
    [6446, 59, "2026-10-12 18:39:10"], // missing_data/2024-03-26/who_md_suicides
    [6447, 59, "2026-10-19 19:09:55"], // fasttrack/latest/tomitaka_2018
    [6448, 59, "2026-10-19 19:10:16"], // fasttrack/latest/draft_joe_idd_oecd
    [6449, 58, "2026-12-07 10:10:09"], // papers/2024-03-26/wuepper_et_al_2020
    [6456, 58, "2026-12-07 10:10:18"], // health/2024-04-02/organ_donation_and_transplantation
    [6457, 59, "2026-10-19 20:04:03"], // artificial_intelligence/2024-04-02/dynabench
    [6458, 59, "2026-10-19 19:47:11"], // health/2024-03-21/gmh_countdown
    [6460, 59, "2026-10-19 19:10:10"], // fasttrack/latest/north_atlantic_hurricanes_noaa
    [6461, 59, "2026-10-19 19:10:22"], // fasttrack/latest/usa_hurricane_categories_noaa
    [6462, 59, "2026-10-19 19:10:33"], // fasttrack/latest/usa_weather_climate_noaa
    [6463, 59, "2026-10-19 19:10:11"], // fasttrack/latest/global_precipitation_anomaly_noaa
    [6470, 59, "2026-10-19 19:10:36"], // fasttrack/2024-04-17/qubits
    [6473, 79, "2026-11-23 23:09:07"], // who/2024-04-08/polio
    [6474, 58, "2026-12-07 10:10:10"], // health/2024-04-12/polio_free_countries
    [6478, 59, "2026-10-19 19:10:05"], // fasttrack/latest/pig_production_bartlett
    [6480, 59, "2026-10-19 19:10:28"], // fasttrack/2024-04-22/supercomputers
    [6483, 59, "2026-10-19 19:09:54"], // fasttrack/2024-04-25/joe_phd_short_period
    [6489, 59, "2026-10-19 19:09:46"], // fasttrack/latest/lives_saved_vaccination_who
    [6490, 79, "2026-11-23 23:17:16"], // health/2024-04-22/gpei_funding
    [6492, 59, "2026-10-19 20:06:00"], // ggdc/2024-04-26/maddison_project_database
    [6494, 59, "2026-10-19 19:09:58"], // fasttrack/latest/heat_deaths_undp_climate_horizons
    [6495, 59, "2026-10-19 19:09:39"], // fasttrack/latest/infant_mortality_vaccination_shattock
    [6496, 59, "2026-10-19 19:10:35"], // fasttrack/latest/cumulative_lives_saved_vaccination_shattock
    [6497, 59, "2026-10-19 19:25:45"], // regions/2023-01-01/regions
    [6498, 59, "2026-10-19 19:10:17"], // fasttrack/latest/heat_deaths_climate_historical
    [6510, 59, "2026-10-19 19:47:14"], // oecd/2024-04-30/affordable_housing_database
    [6511, 59, "2026-10-12 16:35:02"], // fasttrack/latest/cumulative_conflict_deaths_ucdp
    [6512, 59, "2026-10-19 20:05:57"], // technology/2024-05-13/computer_memory_storage
    [6514, 62, "2025-10-30 00:25:26"], // noaa_ncei/2024-05-09/natural_hazards
    [6515, 59, "2026-10-19 20:04:52"], // forests/2024-05-08/ifl
    [6516, 59, "2026-12-07 13:25:40"], // democracy/2024-05-13/polity
    [6518, 52, "2026-07-30 03:16:03"], // growth/2024-05-16/gdp_historical
    [6525, 54, "2025-10-23 19:42:42"], // neglected_tropical_diseases/2024-05-18/funding
    [6529, 59, "2026-03-26 11:28:55"], // democracy/2024-05-21/bti
    [6530, 59, "2026-10-19 20:03:16"], // democracy/2024-05-22/claassen_mood
    [6531, 59, "2026-10-19 20:05:11"], // democracy/2024-05-22/claassen_satisfaction
    [6533, 62, "2025-10-30 00:33:37"], // news/2024-05-08/guardian_mentions
    [6535, 52, "2025-12-08 13:34:26"], // ihme_gbd/2024-05-20/impairments
    [6536, 59, "2026-10-19 20:03:53"], // news/2024-05-23/gdelt_v2
    [6537, 59, "2026-10-19 19:09:53"], // fasttrack/latest/air_conditioning_rate_iea
    [6539, 59, "2026-10-19 20:07:33"], // who/latest/avian_influenza_ah5n1
    [6540, 59, "2026-10-19 19:10:18"], // fasttrack/latest/projections_air_conditioners_iea
    [6543, 52, "2026-05-07 18:24:03"], // worldbank_wdi/2024-05-20/wdi
    [6545, 52, "2025-11-12 00:34:12"], // ihme_gbd/2024-05-20/gbd_mental_health
    [6546, 54, "2026-02-12 14:43:08"], // ihme_gbd/2024-05-20/gbd_incidence
    [6547, 54, "2026-02-12 14:44:52"], // ihme_gbd/2024-05-20/gbd_prevalence
    [6548, 52, "2025-11-12 00:55:49"], // ihme_gbd/2024-05-20/gbd_cause_dalys
    [6549, 52, "2025-11-12 00:59:29"], // ihme_gbd/2024-05-20/gbd_cause
    [6550, 58, "2026-12-07 10:10:06"], // animal_welfare/2024-06-04/bullfighting_laws
    [6551, 58, "2026-12-07 10:10:21"], // aviation_safety_network/2024-06-05/aviation_statistics
    [6552, 59, "2026-10-19 19:10:00"], // fasttrack/latest/draft_joe_gini_diff_1993_2018
    [6553, 72, "2025-09-25 19:29:51"], // artificial_intelligence/2024-06-06/epoch_compute_cost
    [6555, 59, "2026-10-19 20:48:12"], // smoking/2024-05-30/cigarette_sales
    [6562, 52, "2025-11-12 00:59:14"], // ihme_gbd/2024-06-10/leading_causes_deaths
    [6564, 59, "2026-10-19 19:10:14"], // fasttrack/latest/draft_joe_top1_diff_1993_2018
    [6576, 59, "2026-10-19 19:10:28"], // fasttrack/latest/emissions_energy_heating_cooling_iea
    [6577, 59, "2026-10-19 20:44:39"], // ihme_gbd/2024-05-20/gbd_risk
    [6581, 59, "2026-06-03 09:48:56"], // who/2024-06-17/guinea_worm
    [6593, 52, "2025-11-12 00:50:42"], // ihme_gbd/2024-05-20/gbd_child_mortality
    [6595, 59, "2026-10-19 19:10:07"], // fasttrack/latest/electricity_material_footprint_wang
    [6596, 59, "2026-10-19 19:09:38"], // fasttrack/latest/breakdown_material_footprint_wang
    [6609, 59, "2026-10-19 20:48:12"], // oecd/2024-07-01/road_accidents
    [6610, 59, "2026-10-19 20:05:55"], // igh/2024-07-05/better_data_homelessness
    [6617, 52, "2026-10-25 19:54:14"], // un/2024-07-12/un_wpp
    [6618, 52, "2026-10-25 19:57:40"], // un/2024-07-12/un_wpp_full
    [6619, 52, "2026-10-25 20:11:29"], // demography/2024-07-12/un_wpp_historical
    [6620, 59, "2026-10-19 19:09:44"], // fasttrack/latest/rock_metal_ratio_nassar_wang
    [6621, 79, "2026-11-23 23:08:28"], // demography/2024-07-15/population
    [6625, 59, "2026-10-19 20:03:29"], // geography/2024-07-18/latitude
    [6626, 79, "2026-11-23 23:14:55"], // demography/2024-07-18/population_doubling_times
    [6634, 59, "2026-10-19 19:09:51"], // fasttrack/latest/hdi_per_co2
    [6635, 59, "2026-10-19 20:03:33"], // papers/2024-01-05/anthromes
    [6640, 72, "2025-09-25 19:31:15"], // artificial_intelligence/2024-07-11/epoch_gpus
    [6642, 58, "2026-11-27 09:56:01"], // un/2024-07-08/maternal_mortality
    [6643, 52, "2026-10-13 02:36:21"], // maternal_mortality/2024-07-08/maternal_mortality
    [6645, 58, "2026-07-20 17:10:08"], // cow/2024-07-26/national_material_capabilities
    [6651, 52, "2026-10-13 02:30:19"], // homicide/2024-07-30/homicide_long_run_omm
    [6652, 59, "2026-10-19 20:07:17"], // covid/latest/decoupling
    [6653, 58, "2025-11-28 11:52:33"], // minerals/2024-07-15/minerals
    [6654, 59, "2026-10-19 20:05:45"], // covid/latest/google_mobility
    [6655, 79, "2026-11-23 23:05:44"], // covid/latest/oxcgrt_policy
    [6657, 52, "2026-11-25 19:41:20"], // unicef/2024-07-30/child_migration
    [6658, 52, "2026-10-25 20:29:31"], // un/2024-07-25/refugee_data
    [6659, 52, "2026-10-25 20:22:44"], // idmc/2024-08-02/internal_displacement
    [6662, 52, "2026-10-25 20:20:47"], // who/2024-07-30/ghe
    [6664, 59, "2026-10-19 19:47:54"], // covid/latest/yougov
    [6665, 52, "2025-11-12 00:29:41"], // ihme_gbd/2024-05-20/gbd_drug_risk
    [6666, 59, "2026-10-19 20:05:53"], // covid/latest/testing
    [6668, 59, "2026-10-19 20:02:57"], // covid/latest/sweden_covid
    [6671, 59, "2026-10-19 19:47:41"], // covid/latest/uk_covid
    [6672, 59, "2026-10-19 20:03:31"], // covid/latest/hospital
    [6673, 59, "2026-10-19 19:44:30"], // covid/latest/tracking_r
    [6674, 79, "2026-11-23 23:13:43"], // covid/latest/vaccinations_global
    [6683, 59, "2026-10-19 20:47:56"], // who/latest/monkeypox
    [6685, 58, "2026-01-19 06:58:09"], // tourism/2024-08-17/unwto
    [6687, 59, "2026-10-19 20:06:16"], // biodiversity/2024-08-12/invasive_species
    [6688, 62, "2026-06-19 18:25:35"], // climate/latest/wildfires_by_week_average
    [6691, 58, "2026-08-26 17:51:19"], // health/2024-08-23/eurostat_cancer
    [6692, 59, "2026-10-19 19:47:21"], // covid/latest/vaccinations_age
    [6693, 59, "2026-10-19 20:05:50"], // covid/latest/vaccinations_manufacturer
    [6694, 79, "2026-11-23 23:10:46"], // countries/2024-08-27/gleditsch
    [6697, 52, "2025-11-12 00:30:45"], // ihme_gbd/2024-08-26/gbd_risk_cancer
    [6701, 59, "2026-10-19 20:07:02"], // health/2024-09-05/seattle_pathogens
    [6702, 52, "2026-07-30 01:51:13"], // cancer/2024-08-30/gco_alcohol
    [6703, 52, "2026-10-14 21:04:31"], // who/2024-08-06/mortality_database_cancer_most_common
    [6711, 59, "2026-10-19 19:45:17"], // cancer/2024-09-06/gco_infections
    [6712, 59, "2026-10-19 19:10:01"], // fasttrack/latest/elephant_populations
    [6717, 59, "2026-10-19 20:05:50"], // covid/latest/covax
    [6718, 79, "2026-11-23 23:12:50"], // un/2024-09-11/igme
    [6719, 54, "2025-09-29 10:35:33"], // wb/2024-09-09/food_prices_for_nutrition
    [6721, 59, "2026-10-19 20:07:26"], // covid/latest/infections_model
    [6722, 59, "2026-10-19 20:06:04"], // covid/latest/deaths_vax_status
    [6724, 59, "2026-10-19 19:47:26"], // cancer/2024-09-13/diagnosis_routes_by_route
    [6725, 52, "2026-07-30 01:56:15"], // cancer/2024-09-13/diagnosis_routes_survival
    [6726, 52, "2025-11-12 00:57:45"], // ihme_gbd/2024-09-16/gbd_cancers_deaths
    [6735, 52, "2026-10-25 20:13:21"], // un/2024-10-01/births_by_age
    [6737, 59, "2026-10-19 19:09:42"], // fasttrack/latest/lpi_distribution_wwf
    [6738, 59, "2026-10-19 19:09:59"], // fasttrack/latest/de_sanjose_2019_hpv_cancers
    [6739, 59, "2026-10-19 19:10:20"], // fasttrack/latest/wei_2024_invasive_cervical_cancer_hpv_types
    [6749, 79, "2026-11-23 23:11:36"], // antibiotics/2024-10-09/gram
    [6750, 59, "2026-10-19 19:32:23"], // biodiversity/2024-09-30/living_planet_index_completeness
    [6751, 59, "2026-10-19 19:36:56"], // biodiversity/2024-09-30/living_planet_index_share
    [6752, 59, "2026-10-19 20:03:25"], // biodiversity/2024-09-30/living_planet_index
    [6753, 79, "2026-11-23 23:15:00"], // antibiotics/2024-10-09/gram_level
    [6754, 59, "2026-10-19 19:46:36"], // antibiotics/2024-10-09/gram_children
    [6755, 59, "2026-10-19 20:04:17"], // covid/latest/xm_who
    [6757, 59, "2026-06-04 09:37:37"], // urbanization/2024-10-14/ghsl_degree_of_urbanisation
    [6759, 59, "2026-10-19 19:45:00"], // cancer/2024-10-13/gco_cancer_today_cervical
    [6761, 58, "2026-12-07 14:07:08"], // un/2024-08-27/un_sdg
    [6764, 59, "2026-10-19 19:09:39"], // fasttrack/latest/pepfar_patients_receiving_art
    [6766, 59, "2026-10-19 19:47:36"], // antibiotics/2024-10-23/tracss
    [6767, 59, "2026-10-19 20:07:00"], // antibiotics/2024-10-25/esvac_sales_corrected
    [6768, 59, "2026-10-19 20:05:24"], // antibiotics/2024-10-25/esvac_sales
    [6769, 59, "2026-10-19 20:06:59"], // antibiotics/2024-10-23/animuse_year
    [6776, 59, "2026-10-19 19:09:57"], // fasttrack/latest/simon_ehrlich_wager
    [6789, 59, "2026-10-19 19:10:31"], // fasttrack/latest/useful_energy_cost_way
    [6790, 62, "2026-11-09 17:32:25"], // un/2024-10-21/census_dates
    [6791, 59, "2026-10-19 20:07:08"], // covid/2024-11-05/github_stats
    [6793, 59, "2026-10-19 19:47:24"], // owid/latest/ig_countries
    [6795, 59, "2026-06-03 08:56:51"], // antibiotics/2024-10-18/who_glass_by_antibiotic
    [6797, 59, "2026-10-19 20:05:53"], // covid/latest/countries_reporting
    [6807, 59, "2026-06-03 08:54:52"], // antibiotics/2024-11-15/testing_coverage
    [6808, 59, "2026-06-03 08:56:01"], // antibiotics/2024-11-12/antimicrobial_usage
    [6809, 59, "2026-10-19 20:04:13"], // wb/2024-11-04/edstats
    [6810, 79, "2026-11-23 23:09:12"], // migration/2024-11-18/migration_between_regions
    [6811, 52, "2025-11-12 00:56:26"], // gcp/2024-11-21/global_carbon_budget
    [6814, 52, "2025-09-23 09:55:49"], // climate_watch/2024-11-21/emissions_by_sector
    [6815, 52, "2025-11-12 00:51:44"], // emissions/2024-11-21/national_contributions
    [6822, 59, "2026-10-19 20:01:51"], // antibiotics/2024-11-20/microbe
    [6824, 59, "2026-10-19 19:47:49"], // demography/2024-11-26/multiple_births
    [6825, 59, "2026-10-19 20:04:14"], // antibiotics/2024-12-02/microbe_amr
    [6826, 59, "2026-10-19 20:01:50"], // antibiotics/2024-12-02/microbe_neonatal_amr
    [6832, 58, "2025-11-28 11:52:33"], // minerals/2024-07-15/global_mine_production_by_mineral
    [6835, 54, "2025-09-29 10:33:09"], // demography/2024-12-03/life_expectancy
    [6838, 54, "2025-09-29 10:29:54"], // demography/2024-12-03/fertility_rate
    [6839, 54, "2025-09-29 10:29:55"], // demography/2024-12-03/birth_rate
    [6840, 58, "2026-12-07 10:10:08"], // iea/2024-11-20/fossil_fuel_subsidies
    [6843, 59, "2026-10-19 19:45:37"], // antibiotics/2024-12-03/glass_enrolment
    [6846, 59, "2026-10-19 20:08:51"], // antibiotics/2024-12-04/microbe_total_pathogens_amr
    [6849, 59, "2026-10-19 20:26:52"], // antibiotics/2024-12-05/microbe_total_deaths_by_syndrome_amr
    [6856, 52, "2025-11-12 00:29:28"], // urbanization/2024-12-02/ghsl_urban_centers
    [6857, 79, "2026-11-23 23:11:09"], // demography/2024-12-06/wittgenstein_human_capital
    [6858, 59, "2026-10-19 20:05:59"], // demography/2024-12-05/paternal_ages
    [6859, 79, "2026-11-23 23:16:08"], // education/2024-12-11/people_with_education
    [6862, 79, "2026-11-23 23:17:20"], // malnutrition/2024-12-16/malnutrition
    [6863, 54, "2025-09-29 10:29:52"], // demography/2024-12-18/mean_age_childbearing
    [6864, 79, "2026-11-23 23:05:39"], // wb/2024-12-17/bilateral_remittance
    [6865, 54, "2025-09-29 10:33:20"], // demography/2024-12-17/efr_malani_jacob
    [6866, 62, "2026-06-19 16:33:59"], // animal_welfare/2024-12-17/fur_laws
    [6869, 52, "2026-08-17 19:48:57"], // technology/2024-12-23/internet
    [6870, 52, "2026-10-25 20:09:26"], // health/2024-12-29/isaps_plastic_surgery
    [6873, 59, "2026-10-19 19:45:45"], // health/2024-12-31/height
    [6874, 59, "2025-09-17 09:22:38"], // climate/2025-01-07/total_precipitation_annual
    [6875, 59, "2026-06-15 07:18:08"], // climate/2025-01-07/surface_temperature
    [6876, 59, "2026-06-15 07:18:06"], // climate/2025-01-07/surface_global_monthly_anomaly_all_countries
    [6878, 59, "2026-06-15 07:18:06"], // climate/2025-01-07/surface_temperature_annual_average
    [6879, 59, "2026-06-15 07:18:07"], // climate/2025-01-07/surface_country_level_monthly_anomaly
    [6880, 59, "2026-06-15 07:18:07"], // climate/2025-01-07/surface_temperature_monthly
    [6881, 59, "2026-06-15 07:18:07"], // climate/2025-01-07/surface_temperature_anomalies
    [6889, 52, "2026-08-17 17:58:13"], // who/2025-01-13/polio_vaccine_schedule
    [6892, 59, "2026-10-12 17:37:18"], // un/2025-01-14/married_women
    [6895, 54, "2025-09-29 10:33:10"], // demography/2025-01-20/deaths
    [6904, 59, "2026-10-19 19:45:57"], // who/2025-01-17/vaccine_stock_out
    [6905, 79, "2026-11-23 23:10:35"], // animal_welfare/2024-12-12/number_of_wild_fish_killed_for_food
    [6906, 58, "2026-12-07 10:10:19"], // animal_welfare/2024-12-12/number_of_farmed_fish
    [6907, 58, "2026-12-07 10:10:14"], // animal_welfare/2025-01-23/number_of_farmed_crustaceans
    [6909, 59, "2026-10-19 19:10:27"], // fasttrack/latest/cdc_measles
    [6910, 59, "2026-10-19 19:46:33"], // un/2024-12-31/households
    [6911, 59, "2026-10-19 19:10:36"], // fasttrack/latest/try_fast_track_in_donor_costs
    [6912, 79, "2026-11-23 23:13:43"], // worldbank_wdi/2025-01-24/wdi
    [6914, 62, "2026-11-06 16:40:31"], // wpf/2025-01-17/famines
    [6915, 62, "2026-11-06 16:40:35"], // wpf/2025-01-17/famines_by_trigger
    [6916, 79, "2026-11-23 23:14:37"], // wpf/2025-01-17/total_famines_by_year_decade
    [6917, 62, "2026-11-06 16:40:35"], // wpf/2025-01-17/famines_by_place
    [6918, 62, "2026-12-02 11:57:16"], // wpf/2025-01-17/famines_by_regime_gdp_population
    [6919, 59, "2026-10-19 19:10:27"], // fasttrack/latest/_1__2018_2023_in_donor_costs_dac_countries__sheet1
    [6920, 59, "2026-10-19 19:10:34"], // fasttrack/latest/_2__2023_in_donor_individual_countries__sheet1
    [6921, 59, "2026-10-19 19:09:52"], // fasttrack/latest/_3__oda_per_refugee__sheet1
    [6922, 59, "2026-10-19 19:10:15"], // fasttrack/latest/_1__2018_2023_in_donor_costs_dac_countries__sheet1__1
    [6923, 59, "2026-10-19 19:10:17"], // fasttrack/latest/road_miles_uk
    [6924, 59, "2026-10-19 19:10:03"], // fasttrack/2024-11-18/supercomputers
    [6926, 59, "2026-10-19 19:10:05"], // fasttrack/latest/poverty_latam_idb
    [6927, 59, "2026-10-19 19:10:04"], // fasttrack/latest/foreign_aid_govt_private
    [6935, 79, "2026-11-23 23:13:44"], // poverty_inequality/2025-01-22/inequality_comparison
    [6936, 59, "2026-10-19 19:09:58"], // fasttrack/latest/right_wrong_track_data
    [6937, 59, "2026-10-19 19:09:55"], // fasttrack/latest/replacement_fertility_basten_scherbov
    [6938, 59, "2026-10-19 20:28:05"], // energy/2025-02-03/energy_prices
    [6939, 59, "2026-10-19 20:07:10"], // who/2025-01-28/vaccine_safety
    [6940, 59, "2026-10-19 20:04:23"], // gavi/2025-02-11/eligibility
    [6950, 52, "2025-12-08 13:32:58"], // oecd/2025-02-19/official_development_assistance
    [6951, 52, "2026-08-17 17:58:53"], // cancer/2025-02-17/gco_cancer_survival
    [6953, 59, "2026-10-19 19:10:23"], // fasttrack/latest/skaaning_democracy_di
    [6954, 52, "2026-10-13 02:38:54"], // health/2025-02-20/measles_deaths_long_run
    [6955, 79, "2026-11-23 23:18:11"], // war/latest/ucdp_preview
    [6956, 52, "2025-11-12 00:29:58"], // health/2025-01-22/unaids
    [6957, 79, "2026-11-23 23:14:37"], // health/2025-02-25/diphtheria_cases
    [6958, 79, "2026-11-23 23:13:01"], // emissions/2025-02-12/ceds_air_pollutants
    [6960, 79, "2026-11-23 23:14:38"], // health/2025-01-22/measles_state_level
    [6961, 59, "2026-10-19 20:25:32"], // health/2025-02-27/tetanus_cases_state_level
    [6962, 59, "2026-10-19 20:25:31"], // health/2025-02-26/polio_cases_state_level
    [6963, 59, "2026-10-19 20:25:33"], // health/2025-02-27/pertussis_cases_state_level
    [6964, 59, "2026-10-19 20:25:31"], // health/2025-02-27/typhoid_fever_cases_state_level
    [6965, 59, "2026-10-19 20:25:30"], // health/2025-02-27/diphtheria_cases_state_level
    [6967, 54, "2025-09-29 10:35:25"], // lazard/2025-02-25/levelized_cost_of_energy
    [6968, 59, "2026-10-19 19:10:08"], // fasttrack/latest/pre_term_births_europe_usa
    [6969, 52, "2026-10-13 02:36:04"], // health/2025-03-04/diphtheria_deaths
    [6971, 54, "2025-10-23 19:41:50"], // survey/2025-03-04/dietary_choices_uk
    [6972, 79, "2026-11-23 23:13:02"], // cdc/2025-03-04/pertussis_cases
    [6974, 52, "2026-10-25 20:26:48"], // democracy/2025-03-05/eiu
    [6975, 52, "2026-10-13 02:40:32"], // health/2025-03-06/pertussis_deaths
    [6980, 59, "2026-10-19 19:46:23"], // space/2025-03-04/cost_of_space_launches
    [6981, 59, "2026-10-19 19:44:59"], // space/2025-03-04/nasa_budget
    [6982, 59, "2026-10-19 20:05:43"], // space/2025-03-04/international_astronaut_database
    [6985, 59, "2026-10-19 19:10:14"], // fasttrack/latest/aiddata_china_fasttrack__sheet1
    [6986, 59, "2026-10-19 19:10:26"], // fasttrack/latest/aiddata_china_fasttrack_2014_2021__sheet1
    [6987, 59, "2026-10-19 19:09:44"], // fasttrack/latest/graduation_aid_returns_table__sheet1
    [6988, 59, "2026-10-19 19:10:29"], // fasttrack/latest/graduation_aid_returns_table
    [6989, 59, "2026-10-19 19:10:38"], // fasttrack/latest/graduation_aid_returns_table_march__sheet1
    [6990, 59, "2026-10-19 19:09:47"], // fasttrack/latest/graduation_returns_table__sheet1
    [6991, 59, "2026-10-19 19:10:32"], // fasttrack/latest/housing_prices_eurostat_q4_2023__sheet1
    [6992, 59, "2026-10-19 20:25:01"], // social_expenditure/2025-03-07/social_expenditure_omm
    [6993, 79, "2026-11-23 23:18:13"], // oecd/2025-03-11/co2_air_transport
    [6994, 52, "2026-10-25 20:25:09"], // health/2025-03-12/polio_cases
    [6995, 52, "2026-10-25 20:27:37"], // health/2025-03-14/polio_deaths
    [6996, 62, "2026-12-08 10:04:28"], // artificial_intelligence/2025-03-12/epoch_compute_intensive_countries
    [6997, 58, "2026-07-07 07:06:17"], // artificial_intelligence/2025-03-12/epoch_aggregates_domain
    [6998, 58, "2026-07-07 07:06:17"], // artificial_intelligence/2025-03-12/epoch_compute_intensive_domain
    [6999, 52, "2026-12-08 12:47:30"], // artificial_intelligence/2025-03-12/epoch
    [7000, 52, "2026-12-08 12:47:30"], // artificial_intelligence/2025-03-12/epoch_aggregates_affiliation
    [7001, 46, "2026-12-08 16:23:15"], // artificial_intelligence/2025-03-12/epoch_regressions
    [7008, 59, "2026-10-19 19:10:24"], // fasttrack/latest/deflated_housing_prices__sheet1
    [7009, 79, "2026-11-23 23:05:29"], // un/2025-03-12/migrant_stock
    [7011, 79, "2026-11-23 23:13:25"], // cdc/2025-03-17/mumps_deaths
    [7012, 79, "2026-11-23 23:14:39"], // cdc/2025-03-17/mumps_cases
    [7013, 79, "2026-11-23 23:11:44"], // cdc/2025-03-19/rubella_cases
    [7014, 52, "2025-11-12 00:47:16"], // wid/2025-03-14/world_inequality_database
    [7017, 59, "2026-10-19 19:09:59"], // fasttrack/latest/number_electricity_fuels_access_wb
    [7022, 79, "2026-11-23 23:12:48"], // faostat/2025-03-17/faostat_fs
    [7029, 59, "2026-10-19 19:10:04"], // fasttrack/latest/measles_cases
    [7030, 59, "2026-10-19 19:09:54"], // fasttrack/latest/housing_construction_permits_europe
    [7031, 59, "2026-10-19 19:10:14"], // fasttrack/latest/housing_overburden_rate_europe
    [7032, 79, "2026-11-23 23:09:36"], // un/2025-03-18/migration_stock_flows
    [7033, 59, "2026-10-19 19:10:30"], // fasttrack/latest/housing_rents_indexed_2002
    [7035, 58, "2026-12-07 10:10:10"], // usda_ers/2025-03-26/food_expenditure
    [7040, 59, "2026-10-19 19:10:12"], // fasttrack/latest/combined_housing_indices_2010
    [7041, 59, "2026-10-19 19:09:42"], // fasttrack/latest/lives_saved_measles_vaccination_who
    [7044, 52, "2025-11-12 00:57:42"], // ihme_gbd/2025-03-31/gbd_child_mortality_leading_causes
    [7045, 54, "2025-10-23 19:45:32"], // cedlas/2025-04-01/sedlac
    [7049, 59, "2026-06-03 08:55:12"], // imf/2025-04-02/public_finances_modern_history
    [7053, 59, "2026-05-19 13:36:04"], // lgbt_rights/2025-04-07/equaldex
    [7054, 79, "2026-11-23 23:18:00"], // who/2025-04-07/gho_smoking
    [7055, 59, "2026-10-19 19:46:29"], // happiness/2025-04-01/happiness_by_age
    [7056, 62, "2026-03-23 13:42:24"], // artificial_intelligence/2025-04-08/ai_index
    [7058, 59, "2026-10-19 19:42:13"], // biodiversity/2021-01-01/habitat_loss
    [7059, 59, "2026-04-10 20:35:08"], // oecd/2025-04-16/income_distribution_database
    [7060, 72, "2025-11-03 13:10:44"], // bls/2025-04-12/us_consumer_prices
    [7061, 59, "2026-10-19 20:50:04"], // war/2025-04-18/peace_diehl
    [7062, 79, "2026-11-23 23:15:11"], // health/2025-04-18/deaths_karlinsky
    [7063, 59, "2026-10-19 20:04:17"], // health/2025-04-22/rinderpest
    [7064, 54, "2025-10-23 19:49:12"], // artificial_intelligence/2025-04-18/cset
    [7066, 62, "2026-06-19 18:24:29"], // un/2025-04-25/long_run_child_mortality
    [7067, 62, "2026-06-19 18:15:22"], // un/2025-03-25/igme
    [7068, 62, "2026-04-23 09:44:33"], // sipri/2025-04-28/military_expenditure
    [7070, 59, "2026-10-19 20:03:17"], // itopf/2025-05-05/oil_spills
    [7071, 59, "2026-03-26 14:29:23"], // democracy/2025-05-05/ert
    [7073, 59, "2026-10-19 19:10:26"], // fasttrack/latest/financial_inclusion_table
    [7074, 59, "2026-10-19 19:10:20"], // fasttrack/latest/extended_financial_inclusion_table
    [7075, 59, "2026-06-03 08:54:43"], // unesco/2025-05-01/education_opri
    [7076, 59, "2026-06-03 09:33:18"], // unesco/2025-05-01/education_sdgs
    [7077, 59, "2026-10-19 19:45:18"], // papers/2025-05-14/davenport_2021
    [7078, 59, "2026-10-19 19:46:17"], // unodc/2025-05-12/corruption
    [7079, 59, "2026-10-19 20:05:17"], // unodc/2025-05-12/justice
    [7080, 52, "2026-12-03 22:26:57"], // emissions/2022-08-30/ipcc_scenarios
    [7081, 79, "2026-11-23 23:15:08"], // corruption/2025-05-12/corruption_barometer
    [7082, 59, "2026-10-19 20:03:19"], // wb/2025-05-12/enterprise_surveys
    [7083, 79, "2026-11-23 23:05:37"], // un/2025-05-07/undp_hdr
    [7084, 59, "2026-10-19 19:09:56"], // fasttrack/latest/global_findex_2021
    [7085, 59, "2026-10-19 19:09:38"], // fasttrack/latest/bank_account_selected_countries_global_findex_2021
    [7086, 59, "2026-10-19 19:10:25"], // fasttrack/latest/account_ownership_by_region
    [7089, 59, "2026-10-19 20:07:04"], // corruption/2025-05-13/perception_index
    [7090, 59, "2026-10-19 20:07:31"], // cdc/2025-05-19/tuberculosis
    [7094, 79, "2026-11-23 23:15:09"], // un/2025-05-15/un_members
    [7095, 58, "2026-12-07 10:10:08"], // war/2025-05-15/strategic_nuclear_forces
    [7097, 59, "2026-05-14 10:39:22"], // war/2025-05-15/nuclear_weapons_treaties_country_counts
    [7098, 59, "2026-05-14 10:39:21"], // war/2025-05-15/nuclear_weapons_treaties
    [7104, 59, "2026-10-19 20:06:26"], // wb/2025-05-21/findex
    [7105, 59, "2026-04-10 20:31:39"], // gfs/2024-11-11/gfs_wave_one
    [7106, 59, "2026-06-04 10:00:56"], // unodc/2025-05-28/homicide
    [7107, 59, "2026-10-19 20:05:40"], // wb/2025-04-14/world_bank_pip
    [7108, 58, "2026-11-26 08:02:14"], // forests/2025-05-09/forest_share
    [7110, 59, "2026-04-10 20:34:49"], // rff/2025-06-02/emissions_weighted_carbon_price
    [7111, 59, "2026-04-10 20:34:50"], // rff/2025-06-02/world_carbon_pricing
    [7113, 59, "2026-06-03 10:28:32"], // who/2025-05-19/gho
    [7114, 58, "2026-01-19 06:49:22"], // tuberculosis/2025-06-06/burden_estimates
    [7115, 59, "2026-10-19 19:45:31"], // education/2025-06-09/literacy_1451_1800
    [7116, 59, "2026-10-19 19:46:04"], // education/2025-06-10/literacy_1900_1950
    [7117, 59, "2026-10-19 19:47:55"], // education/2025-06-10/literacy_1950
    [7118, 59, "2026-10-19 19:47:39"], // vcp/2025-06-04/vaccine_confidence
    [7119, 79, "2026-11-23 23:18:05"], // war/2025-06-16/ucdp_prio
    [7120, 79, "2026-11-23 23:16:35"], // war/2025-06-13/ucdp
    [7122, 58, "2026-01-19 06:29:02"], // tuberculosis/2025-06-16/drug_resistance_surveillance
    [7123, 58, "2026-01-19 06:42:24"], // tuberculosis/2025-06-16/budget
    [7125, 58, "2026-01-19 06:42:28"], // tuberculosis/2025-06-16/laboratories
    [7126, 59, "2026-01-27 08:39:40"], // tuberculosis/2025-06-16/burden_disaggregated
    [7127, 72, "2026-06-22 14:06:27"], // literacy/2025-06-11/historic_literacy_omm
    [7129, 59, "2026-10-19 19:09:50"], // fasttrack/latest/uk_road_deaths_ons
    [7130, 59, "2026-10-19 19:10:24"], // fasttrack/latest/national_surveys_conducted_by_dhs
    [7131, 59, "2026-10-19 19:10:14"], // fasttrack/latest/un_mmeig_countries_dhs_only_source
    [7132, 59, "2026-10-19 19:10:22"], // fasttrack/latest/annual_number_dhs_surveys_by_type
    [7133, 59, "2026-10-19 19:09:40"], // fasttrack/latest/countries_dhs_surveys_ongoing_before_termination
    [7134, 52, "2026-08-12 10:24:18"], // irena/2025-06-20/renewable_energy_patents
    [7135, 59, "2026-10-19 19:47:53"], // oecd/2025-06-20/housing_prices
    [7136, 52, "2026-04-02 16:34:17"], // democracy/2025-06-26/lexical_index
    [7137, 59, "2026-10-19 20:27:01"], // housing/2025-06-25/knoll_prices
    [7138, 59, "2026-06-03 10:14:30"], // pew/2025-06-27/same_sex_marriage
    [7139, 59, "2026-10-19 19:45:52"], // ivs/2025-06-27/integrated_values_surveys
    [7140, 62, "2026-07-07 12:27:56"], // wb/2025-07-01/income_groups
    [7142, 59, "2026-06-04 10:00:31"], // lgbt_rights/2025-07-09/criminalization_mignot
    [7143, 59, "2026-10-19 19:29:17"], // oecd/2025-07-03/affordable_housing
    [7145, 58, "2026-08-26 18:38:12"], // health_expenditure/2025-07-10/health_expenditure_omm
    [7147, 59, "2026-10-19 20:02:20"], // media_cloud/2025-05-19/media_deaths
    [7148, 52, "2026-10-13 02:40:54"], // who/2025-07-15/vaccination_coverage
    [7149, 59, "2026-10-19 20:05:23"], // who/2025-07-15/vaccination_introductions
    [7150, 59, "2026-10-19 19:10:12"], // fasttrack/latest/material_footprint_end_use_eu
    [7151, 59, "2026-10-19 20:42:17"], // energy/2025-06-27/fossil_fuel_reserves_production_ratio
    [7152, 59, "2026-10-19 20:27:32"], // energy_institute/2025-06-27/statistical_review_of_world_energy
    [7153, 59, "2026-10-19 20:42:19"], // energy/2025-06-27/global_primary_energy
    [7154, 52, "2026-10-25 20:26:02"], // energy/2025-06-27/fossil_fuel_production
    [7155, 52, "2026-05-07 18:23:58"], // energy/2025-06-27/primary_energy_consumption
    [7156, 52, "2026-10-25 20:24:47"], // energy/2025-06-27/energy_mix
    [7157, 58, "2026-01-08 17:24:46"], // energy/2025-06-27/electricity_mix
    [7158, 58, "2026-01-08 17:24:47"], // energy/2025-06-27/uk_historical_electricity
    [7159, 59, "2026-10-19 19:10:34"], // fasttrack/latest/draft_joe_ipl_data
    [7165, 52, "2026-08-12 10:24:15"], // irena/2025-07-18/renewable_capacity_by_technology
    [7166, 52, "2026-08-12 10:24:16"], // irena/2025-07-18/renewable_capacity
    [7167, 59, "2026-10-19 19:47:34"], // wb/2025-06-11/harmonized_national_poverty_lines
    [7169, 59, "2026-10-19 19:47:46"], // happiness/2025-07-22/life_in_five_years_and_life_today
    [7170, 52, "2025-11-12 00:32:11"], // lis/2025-07-23/luxembourg_income_study
    [7171, 59, "2026-10-19 20:06:11"], // health/2025-07-16/drug_approvals
    [7172, 59, "2026-10-19 19:10:09"], // fasttrack/latest/guinea_worm_cases
    [7174, 59, "2025-09-22 18:59:31"], // ggdc/2025-07-31/penn_world_table
    [7175, 59, "2026-10-12 18:06:34"], // who/2025-04-17/mortality_database
    [7176, 59, "2026-10-19 20:02:59"], // housing/2025-07-11/korevaar
    [7177, 59, "2026-10-12 18:01:19"], // who/2025-08-06/icd_codes
    [7178, 52, "2026-10-14 21:08:28"], // who/2025-08-05/mortality_database_cancer
    [7179, 52, "2026-10-13 02:20:29"], // homicide/2025-08-06/who_mort_db
    [7180, 59, "2026-10-12 17:31:37"], // who/2025-08-06/self_inflicted_injuries
    [7181, 59, "2026-10-12 17:36:38"], // who/2025-08-06/mortality_database_vaccine_preventable
    [7182, 59, "2026-10-19 20:05:47"], // cancer/2025-08-08/gco_cancer_over_time_cervical
    [7184, 62, "2025-09-19 10:57:49"], // wb/2025-08-07/world_bank_pip
    [7185, 59, "2026-10-19 19:45:57"], // working_hours/2025-08-05/huberman_minns
    [7186, 59, "2026-10-19 20:42:31"], // working_hours/2025-08-05/working_hours_omm
    [7187, 59, "2026-10-19 20:26:24"], // who/2025-08-01/guinea_worm
    [7188, 59, "2026-10-19 19:10:32"], // fasttrack/latest/breakdown_material_footprint_eu
    [7189, 59, "2026-10-19 19:10:32"], // fasttrack/latest/wolbachia_dengue_indonesia_rct
    [7190, 59, "2026-10-19 19:32:25"], // health/2025-07-28/clinical_trials
    [7191, 62, "2026-06-19 16:33:12"], // neglected_tropical_diseases/2025-08-20/schistosomiasis
    [7192, 62, "2026-06-19 16:33:10"], // neglected_tropical_diseases/2025-08-20/lymphatic_filariasis
    [7193, 59, "2026-06-03 08:53:43"], // neglected_tropical_diseases/2025-08-20/funding
    [7194, 52, "2026-12-08 12:47:30"], // education/2025-08-20/harmonized_scores
    [7195, 52, "2026-10-25 20:25:02"], // un/2025-07-03/refugee_data
    [7196, 79, "2026-11-23 23:05:26"], // forests/2025-08-26/tree_cover_loss_by_driver
    [7197, 52, "2026-07-30 02:58:54"], // irena/2025-08-22/renewable_power_generation_costs
    [7198, 52, "2026-08-12 10:29:55"], // energy/2025-08-22/photovoltaic_cost_and_capacity
    [7199, 59, "2026-10-19 19:45:32"], // language/2025-09-03/ethnologue
    [7200, 52, "2025-11-12 00:14:30"], // un/2025-08-29/maternal_mortality
    [7201, 52, "2025-11-12 00:51:46"], // maternal_mortality/2025-09-02/maternal_mortality
    [7203, 52, "2025-10-17 14:01:37"], // iucn/2025-09-05/threatened_and_evaluated_species
    [7204, 59, "2026-10-19 19:10:08"], // fasttrack/latest/smokers_vapers_great_britain
    [7205, 52, "2025-10-17 14:01:38"], // iucn/2025-09-08/endemic_vertebrates
    [7206, 52, "2026-10-22 21:48:18"], // imf/2025-07-08/trade
    [7207, 52, "2025-10-17 14:01:38"], // iucn/2025-09-09/endemic_invertebrates
    [7208, 54, "2025-09-09 13:40:22"], // iucn/2025-09-09/iucn_number_each_status
    [7209, 46, "2026-11-06 10:19:56"], // wb/2025-09-08/gender_statistics
    [7210, 52, "2026-10-25 20:27:57"], // wb/2025-09-08/gender_statistics_country_counts
    [7211, 52, "2026-07-30 03:08:57"], // worldbank_wdi/2025-09-08/wdi
    [7212, 59, "2026-10-19 19:47:40"], // survey/2025-09-12/acceptability_of_uk_farming_practices
    [7213, 62, "2026-02-05 11:21:15"], // un/2025-08-12/ilostat
    [7214, 59, "2026-10-19 20:42:21"], // lazard/2025-09-17/levelized_cost_of_energy
    [7215, 59, "2026-10-19 19:10:05"], // fasttrack/latest/majorpowerdeaths
    [7216, 58, "2026-12-07 10:10:08"], // energy/2025-09-18/historical_energy_costs
    [7217, 58, "2026-01-19 06:50:02"], // climate_watch/2025-09-19/emissions_by_sector
    [7218, 59, "2026-10-19 20:27:00"], // trade/2025-09-22/wto_trade_growth
    [7219, 59, "2025-09-26 08:19:24"], // climate/2025-09-22/sea_ice_extent_by_decade
    [7220, 59, "2025-09-26 08:09:26"], // climate/2025-09-22/sea_ice_extent_by_year
    [7221, 59, "2025-09-26 08:19:24"], // climate/2025-09-22/sea_ice_anomalies_by_month
    [7222, 59, "2025-09-26 08:19:26"], // climate/2025-09-22/climate_change_impacts_annual
    [7223, 59, "2025-09-26 08:19:26"], // climate/2025-09-22/climate_change_impacts_monthly
    [7224, 59, "2026-10-19 19:31:26"], // papers/2017-04-24/historical_employment_and_output_by_sector__owid__2017
    [7225, 79, "2026-11-23 23:15:51"], // un/2025-09-25/plastic_waste_2023_2024
    [7226, 46, "2026-09-09 23:28:09"], // oecd/2025-10-07/family_database
    [7227, 59, "2026-10-19 19:10:21"], // fasttrack/latest/smoking_young_people_england
    [7228, 58, "2026-12-07 10:10:08"], // ons/2025-10-07/divorces_by_year
    [7229, 58, "2026-12-07 10:10:10"], // ons/2025-10-07/divorces
    [7230, 59, "2026-10-19 19:46:59"], // ons/2025-10-07/marriages
    [7231, 59, "2026-10-19 20:28:01"], // ggdc/2025-10-09/penn_world_table
    [7232, 59, "2026-06-03 08:50:37"], // emissions/2025-09-24/emissions_by_custom_sector
    [7233, 58, "2026-12-07 10:10:08"], // wb/2025-08-04/food_prices_for_nutrition
    [7234, 58, "2026-07-07 07:06:16"], // artificial_intelligence/2025-10-10/epoch_gpus
    [7235, 62, "2026-01-21 18:03:05"], // wb/2025-10-09/world_bank_pip
    [7236, 52, "2025-11-12 00:29:23"], // agriculture/2025-10-16/corn_yields
    [7237, 59, "2026-10-19 19:45:58"], // agriculture/2025-10-15/crop_yields_in_southern_africa
    [7238, 52, "2026-10-23 12:56:55"], // hmd/2025-10-22/hmd
    [7239, 52, "2026-10-25 20:09:32"], // demography/2025-10-22/birth_rate
    [7240, 52, "2026-10-23 12:56:26"], // hmd/2025-10-22/hmd_country
    [7241, 52, "2026-10-25 20:14:21"], // demography/2025-10-22/deaths
    [7242, 52, "2026-10-25 20:14:20"], // demography/2025-10-22/efr_malani_jacob
    [7243, 52, "2026-10-23 12:56:51"], // demography/2025-10-22/survivor_percentiles
    [7244, 52, "2026-10-23 12:57:16"], // demography/2025-10-22/broken_limits_le
    [7245, 52, "2026-10-23 12:57:23"], // demography/2025-10-22/life_tables
    [7246, 52, "2026-10-25 20:21:10"], // demography/2025-10-22/life_expectancy
    [7247, 52, "2026-10-23 12:57:17"], // demography/2025-10-22/phi_gender_le
    [7248, 52, "2026-10-23 12:58:13"], // demography/2025-10-22/gini_le
    [7249, 52, "2026-10-25 20:13:27"], // demography/2025-10-22/mean_age_childbearing
    [7250, 59, "2026-10-19 20:03:43"], // hmd/2025-10-22/hfd
    [7251, 52, "2026-10-25 20:12:41"], // demography/2025-10-22/fertility_rate
    [7252, 59, "2026-04-30 07:46:23"], // artificial_intelligence/2025-10-22/cset
    [7253, 52, "2026-07-30 02:02:47"], // cardiovascular_diseases/2025-10-21/esc
    [7255, 59, "2026-10-19 20:03:52"], // biotech/2025-09-09/epoch_database_growth
    [7256, 79, "2026-11-23 23:15:22"], // news/2025-10-29/guardian_mentions
    [7257, 58, "2026-12-07 10:10:13"], // noaa_ncei/2025-10-30/natural_hazards
    [7258, 59, "2026-04-30 07:53:35"], // emdat/2025-10-29/natural_disasters_global_by_type
    [7259, 59, "2026-04-30 07:53:34"], // emdat/2025-10-29/natural_disasters_global_by_deaths
    [7260, 59, "2026-04-30 07:53:35"], // emdat/2025-10-29/natural_disasters_impact
    [7261, 59, "2026-04-30 07:53:56"], // emdat/2025-10-29/natural_disasters
    [7262, 59, "2026-10-19 20:03:24"], // research_development/2025-10-27/patents
    [7263, 79, "2026-11-23 23:11:43"], // pew/2025-10-31/religious_composition
    [7264, 62, "2025-11-10 14:10:28"], // wb/2025-11-10/poverty_projections
    [7265, 49, "2026-11-26 12:31:38"], // poverty_inequality/2025-10-23/historical_poverty
    [7266, 52, "2026-10-25 20:29:52"], // gcp/2025-11-13/global_carbon_budget
    [7267, 62, "2026-03-23 13:42:18"], // artificial_intelligence/2025-11-11/nvidia_revenue
    [7268, 58, "2025-11-17 10:36:22"], // climate/2025-11-17/sea_ice_extent_by_year
    [7269, 58, "2025-11-17 10:36:25"], // climate/2025-11-17/sea_ice_anomalies_by_month
    [7270, 58, "2025-11-17 10:36:26"], // climate/2025-11-17/sea_ice_extent_by_decade
    [7271, 58, "2025-11-17 10:36:32"], // climate/2025-11-17/climate_change_impacts_annual
    [7272, 58, "2025-11-17 10:36:31"], // climate/2025-11-17/climate_change_impacts_monthly
    [7273, 62, "2025-11-18 10:08:24"], // imf/2025-11-06/world_economic_outlook
    [7274, 46, "2026-01-27 08:35:51"], // us_census_bureau/2025-11-17/datacenter_construction
    [7275, 59, "2026-10-19 19:10:37"], // fasttrack/latest/religiosity_united_states_gallup
    [7276, 59, "2026-06-03 08:55:04"], // artificial_intelligence/2025-11-10/ireland_metered_consumption
    [7277, 58, "2026-12-07 10:10:10"], // energy/2025-11-19/historical_battery_costs
    [7278, 58, "2026-12-07 14:17:16"], // un/2025-10-29/un_sdg
    [7279, 70, "2026-12-01 09:13:13"], // ihme_gbd/2025-11-18/gbd_child_treemap
    [7280, 70, "2026-12-01 09:13:47"], // ihme_gbd/2025-10-13/gbd_treemap
    [7281, 59, "2026-10-19 19:10:19"], // fasttrack/latest/cleaned_traced_news_sentiment
    [7282, 59, "2026-10-12 17:32:42"], // who/2025-12-01/hpv_vaccination_coverage
    [7283, 59, "2026-10-19 19:47:56"], // benchmark_mineral_intelligence/2025-12-02/battery_cell_prices
    [7284, 58, "2026-12-07 10:10:19"], // emissions/2025-12-04/national_contributions
    [7285, 72, "2025-12-09 18:58:05"], // artificial_intelligence/2025-12-09/robotaxis
    [7286, 79, "2026-11-23 23:05:39"], // fao/2025-12-05/fra
    [7287, 59, "2026-10-19 19:09:58"], // fasttrack/latest/end_of_slavery
    [7288, 59, "2026-10-19 19:46:52"], // oecd/2025-12-11/social_expenditure
    [7289, 59, "2026-06-03 09:26:35"], // oecd/2025-12-11/health_expenditure
    [7290, 79, "2026-11-23 23:05:46"], // urbanization/2025-12-10/ghsl_countries
    [7291, 79, "2026-11-23 23:10:30"], // urbanization/2025-12-10/ghsl_urban_centers
    [7293, 59, "2026-10-19 19:47:23"], // fbi/2025-11-21/summary_reporting_system_estimates
    [7294, 59, "2026-10-19 19:44:24"], // ons/2025-11-26/crime_survey
    [7295, 72, "2026-01-23 14:26:51"], // health/2025-12-15/unaids
    [7296, 59, "2026-10-19 20:27:02"], // minerals/2025-12-15/global_mine_production_by_mineral
    [7297, 59, "2026-10-19 20:27:10"], // minerals/2025-12-15/minerals
    [7298, 62, "2026-02-11 15:44:20"], // lis/2025-12-12/luxembourg_income_study
    [7299, 59, "2026-10-19 20:07:08"], // tsmc/2025-11-10/operating_data
    [7300, 59, "2026-10-19 20:07:47"], // tsmc/2025-11-10/monthly_revenue
    [7301, 59, "2026-10-19 19:45:23"], // ophi/2025-12-23/multidimensional_poverty_index
    [7303, 79, "2026-11-23 23:17:19"], // forests/2025-12-29/forest_share
    [7304, 59, "2026-10-19 20:04:54"], // iucn/2026-01-05/iucn_number_each_status
    [7305, 59, "2026-10-19 19:45:28"], // iucn/2026-01-05/threatened_and_evaluated_species
    [7306, 59, "2026-10-19 20:05:47"], // iucn/2026-01-05/endemic_invertebrates
    [7307, 59, "2026-10-19 20:03:44"], // iucn/2026-01-05/endemic_vertebrates
    [7308, 52, "2026-04-17 16:01:26"], // artificial_intelligence/2025-11-07/energy_ai
    [7309, 59, "2026-10-19 20:01:43"], // core_econ/2026-01-07/growth_rate_gdp_productivity
    [7310, 59, "2026-10-19 20:06:59"], // emissions/2025-11-26/emission_factors
    [7311, 59, "2026-10-19 19:47:56"], // space/2026-01-08/gravitational_wave_events
    [7312, 59, "2026-10-19 20:05:44"], // space/2026-01-08/exoplanets
    [7313, 59, "2026-10-19 19:45:27"], // space/2026-01-08/near_earth_asteroids
    [7314, 58, "2026-01-09 11:15:02"], // space/2026-01-08/object_launches
    [7315, 58, "2026-12-07 10:10:09"], // space/2026-01-08/lower_earth_objects_by_type
    [7316, 58, "2026-12-07 10:10:10"], // space/2026-01-08/non_debris_objects_by_orbit
    [7317, 58, "2026-01-19 06:58:18"], // energy/2026-01-09/electricity_mix
    [7318, 58, "2026-01-19 06:59:19"], // energy/2026-01-09/uk_historical_electricity
    [7319, 79, "2026-12-02 15:18:37"], // wash/2025-12-08/household
    [7320, 58, "2026-12-07 10:10:09"], // survey/2026-01-13/acceptability_of_us_farming_practices
    [7321, 58, "2026-01-15 09:30:54"], // climate/2026-01-14/sea_ice_extent_by_year
    [7322, 59, "2026-04-10 20:07:18"], // climate/2026-01-14/sea_ice_anomalies_by_month
    [7323, 58, "2026-01-15 09:30:54"], // climate/2026-01-14/sea_ice_extent_by_decade
    [7324, 59, "2026-04-10 21:11:35"], // climate/2026-01-14/climate_change_impacts_monthly
    [7325, 59, "2026-04-10 21:11:33"], // climate/2026-01-14/climate_change_impacts_annual
    [7326, 52, "2026-11-25 19:41:21"], // unicef/2026-01-07/child_migration
    [7327, 59, "2026-06-03 08:57:10"], // climate/2026-01-16/total_precipitation_annual
    [7328, 72, "2026-01-20 21:10:45"], // ifr/2026-01-14/robot_density
    [7329, 59, "2026-10-19 19:10:25"], // fasttrack/latest/residential_electricity_consumption
    [7330, 62, "2026-02-11 15:46:01"], // wid/2026-01-12/world_inequality_database
    [7331, 59, "2026-10-19 20:04:15"], // plastic_waste/2026-01-14/cottom_plastic_waste
    [7332, 58, "2026-12-07 10:10:07"], // papers/2026-01-20/anshassi_waste_management
    [7333, 79, "2026-11-23 23:11:32"], // health/2026-01-19/unaids
    [7334, 52, "2026-04-17 16:00:16"], // energy/2026-01-26/electricity_mix
    [7335, 52, "2026-04-17 16:01:27"], // energy/2026-01-26/uk_historical_electricity
    [7336, 59, "2026-04-10 20:39:53"], // wb/2026-01-22/world_bank_pip
    [7337, 79, "2026-11-23 23:14:39"], // papers/2026-01-27/meijer_2021
    [7338, 59, "2026-10-19 20:08:15"], // light/2026-01-21/energy_innovation_long_run
    [7339, 59, "2026-10-19 20:27:57"], // light/2025-12-29/energy_innovation_long_run
    [7340, 59, "2026-10-19 19:46:14"], // core_econ/2026-01-30/unemployment_rate_benefits
    [7341, 58, "2026-02-02 08:19:59"], // survey/2026-02-02/dietary_choices_uk
    [7342, 59, "2026-09-07 07:10:37"], // artificial_intelligence/2026-01-30/frontiermath
    [7343, 59, "2026-10-19 19:47:37"], // technology/2026-02-01/top500_supercomputers
    [7344, 79, "2026-11-23 23:14:32"], // worldbank_wdi/2026-01-29/wdi
    [7345, 79, "2026-11-23 23:05:42"], // demography/2026-02-04/census_us_idb
    [7346, 79, "2026-11-23 23:17:19"], // tourism/2026-01-21/unwto
    [7347, 79, "2026-11-23 23:05:31"], // tuberculosis/2026-02-05/budget
    [7348, 79, "2026-11-23 23:13:47"], // tuberculosis/2026-02-05/burden_estimates
    [7349, 59, "2026-10-19 20:06:09"], // tuberculosis/2026-02-05/expenditure
    [7350, 79, "2026-11-23 23:05:27"], // tuberculosis/2026-02-05/drug_resistance_surveillance
    [7351, 59, "2026-10-19 20:05:14"], // tuberculosis/2026-02-05/outcomes
    [7352, 79, "2026-11-23 23:05:45"], // tuberculosis/2026-02-05/laboratories
    [7353, 79, "2026-11-23 23:11:31"], // tuberculosis/2026-02-05/burden_disaggregated
    [7354, 79, "2026-11-23 23:05:30"], // demography/2026-02-05/ihme_2020
    [7355, 59, "2026-10-12 18:01:09"], // artificial_intelligence/2026-02-05/stackoverflow_ai_usage
    [7356, 79, "2026-11-23 23:13:50"], // crime/2026-01-21/prison_rates
    [7357, 79, "2026-11-23 23:15:02"], // climate_watch/2026-02-10/emissions_by_sector
    [7358, 46, "2026-11-10 16:18:12"], // un/2026-02-03/ilostat
    [7359, 52, "2026-10-25 20:14:03"], // ihme_gbd/2026-02-07/gbd_cause_dalys
    [7360, 52, "2026-10-25 20:27:44"], // ihme_gbd/2026-02-11/gbd_child_mortality_leading_causes
    [7361, 52, "2026-10-25 20:27:56"], // ihme_gbd/2026-02-11/gbd_cancers_deaths
    [7362, 52, "2026-10-25 20:25:03"], // ihme_gbd/2026-02-07/gbd_cause_deaths
    [7363, 52, "2026-10-25 20:28:00"], // ihme_gbd/2026-02-11/leading_causes_deaths
    [7364, 79, "2026-11-23 23:11:26"], // demography/2026-02-11/wittgenstein_human_capital
    [7365, 52, "2026-04-17 16:01:25"], // energy/2026-02-06/global_historical_electricity_scaling
    [7366, 52, "2026-10-25 20:13:20"], // ihme_gbd/2026-02-07/gbd_mental_health
    [7367, 52, "2026-10-25 20:22:34"], // ihme_gbd/2026-02-07/gbd_risk_deaths
    [7368, 52, "2026-10-25 20:17:03"], // ihme_gbd/2026-02-07/gbd_incidence
    [7369, 52, "2026-10-25 20:17:52"], // ihme_gbd/2026-02-07/gbd_prevalence
    [7370, 52, "2026-10-25 20:13:25"], // ihme_gbd/2026-02-07/gbd_risk_dalys
    [7371, 52, "2026-10-25 20:14:18"], // ihme_gbd/2026-02-07/gbd_risk_cancer
    [7372, 52, "2026-10-25 20:14:41"], // ihme_gbd/2026-02-07/gbd_child_mortality
    [7373, 54, "2026-02-13 14:44:37"], // ihme_gbd/2026-02-07/impairments
    [7374, 52, "2026-10-25 20:13:26"], // ihme_gbd/2026-02-07/gbd_mental_health_burden_dalys
    [7375, 79, "2026-10-20 11:29:44"], // ihme_gbd/2026-02-07/gbd_healthy_life_expectancy
    [7376, 59, "2026-10-19 20:06:10"], // pew/2026-02-16/trust_us_government
    [7377, 59, "2026-10-19 20:03:54"], // oecd/2026-02-17/trust_in_government
    [7378, 59, "2026-10-19 19:09:49"], // fasttrack/latest/gov_torture_kill
    [7379, 79, "2026-11-23 23:17:18"], // labor/2026-02-17/female_labor_force_participation_omm
    [7380, 59, "2026-10-19 20:27:57"], // un/2026-02-17/wup_national_definitions
    [7381, 59, "2026-10-19 19:46:24"], // space/2026-02-25/object_launches
    [7382, 79, "2026-11-23 23:11:38"], // faostat/2026-02-25/faostat_cisp
    [7383, 79, "2026-11-23 23:11:43"], // faostat/2026-02-25/faostat_rp
    [7384, 79, "2026-11-23 23:13:56"], // faostat/2026-02-25/faostat_lc
    [7385, 79, "2026-11-23 23:14:51"], // faostat/2026-02-25/faostat_rl
    [7386, 79, "2026-11-23 23:11:41"], // faostat/2026-02-25/faostat_fs
    [7387, 79, "2026-11-23 23:13:23"], // faostat/2026-02-25/faostat_rfn
    [7388, 79, "2026-11-23 23:15:48"], // faostat/2026-02-25/faostat_sdgb
    [7389, 79, "2026-11-23 23:15:43"], // faostat/2026-02-25/faostat_qv
    [7390, 79, "2026-11-23 23:12:04"], // faostat/2026-02-25/faostat_qi
    [7391, 79, "2026-11-23 23:12:42"], // faostat/2026-02-25/faostat_qcl
    [7392, 79, "2026-11-23 23:17:05"], // faostat/2026-02-25/faostat_fbsc
    [7393, 59, "2026-06-04 10:11:06"], // faostat/2026-02-25/additional_variables
    [7394, 59, "2026-10-19 19:47:18"], // survey/2026-02-02/dietary_choices
    [7395, 58, "2026-12-07 10:10:11"], // survey/2026-02-02/dietary_choices_uk_by_age
    [7396, 79, "2026-11-23 23:18:10"], // worldbank_wdi/2026-02-27/wdi
    [7397, 59, "2026-06-03 09:25:39"], // climate/2026-03-02/nasa_ozone_hole
    [7398, 59, "2026-10-19 20:05:10"], // survey/2026-03-02/animals_food_and_technology
    [7399, 79, "2026-11-23 23:12:51"], // animal_welfare/2026-03-03/land_animals_killed_for_food
    [7400, 79, "2026-11-23 23:17:58"], // agriculture/2026-03-02/long_term_food_and_agriculture_trends
    [7401, 79, "2026-11-23 23:18:16"], // animal_welfare/2026-03-03/animals_used_for_food
    [7402, 59, "2026-10-19 20:03:48"], // agriculture/2026-03-02/corn_yields
    [7403, 58, "2026-12-07 10:10:09"], // usda_ers/2026-03-02/food_expenditure_in_us
    [7404, 79, "2026-11-23 23:17:55"], // agriculture/2026-03-02/daily_calories_per_person
    [7405, 79, "2026-11-23 23:18:14"], // agriculture/2026-03-02/long_term_crop_yields
    [7406, 79, "2026-11-23 23:18:22"], // agriculture/2026-03-02/attainable_yields
    [7407, 59, "2026-10-19 19:35:11"], // plastic_pollution/2021-04-30/plastic_ocean_pollution__meijer_et_al__2021
    [7408, 59, "2026-10-19 19:38:25"], // food/2019-10-08/environmental_impacts_of_food__poore__and__nemecek__2018
    [7409, 59, "2026-06-03 08:50:51"], // labor/2024-01-03/shares_and_numbers_employed_by_sector__world_bank_and_historical_sources
    [7410, 59, "2026-10-19 19:32:14"], // health/2019-05-14/human_height__ncd_risc__2017
    [7411, 59, "2026-10-19 19:41:39"], // agriculture/2017/share_of_landowners_who_are_female__fao__2017
    [7412, 59, "2026-10-19 19:29:10"], // poverty_inequality/2019/extreme_poverty_in_absolute_numbers__ravallion__2016__updated_with_world_bank__2019
    [7413, 59, "2026-10-19 19:37:33"], // economics/2016/eci_country_rankings__observatory_of_economic_complexity__2016__and_the_atlas_of_economic_complexity__2016
    [7414, 59, "2026-10-19 19:37:24"], // plastic_waste/2015/plastic_waste__jambeck_et_al__2015
    [7415, 59, "2026-10-19 19:42:27"], // demography/2021/share_of_one_person_households__owid_based_on_un_and_other_sources
    [7416, 59, "2026-10-19 19:33:55"], // technology/2004/technology_diffusion__comin_and_hobijn__2004__and_others
    [7417, 59, "2026-10-19 19:30:18"], // economics/2016/long_term_productivity__bergeaud_cette_and_lecat__2016
    [7418, 59, "2026-10-19 19:29:09"], // health/2021/childhood_vaccination_policies__vanderslott_et_al__2021
    [7419, 59, "2026-10-19 19:32:17"], // health/2019/deaths_attributed_to_air_pollution__lelieveld_et_al__2019
    [7420, 59, "2026-10-19 19:32:47"], // tourism/2019/air_travel_trips_per_capita__airbus__2019
    [7421, 59, "2026-10-19 19:28:47"], // biodiversity/2018/global_bleaching_events__hughes_et_al__2018
    [7422, 59, "2026-10-19 19:29:06"], // food/2018/food_emissions_by_life_cycle_stage__poore_and_nemecek__2018
    [7423, 59, "2026-10-19 19:31:14"], // health/2023/influenza_vaccination_rates_in_over_65s__oecd
    [7424, 59, "2026-10-19 19:43:29"], // trade/2014/world_trade_based_on_own_estimates__pct_of_gdp__klasing_and_milionis__2014__split
    [7425, 59, "2026-10-19 19:28:30"], // biodiversity/2020/marine_stocks_by_region_and_taxa__ramlegacy
    [7426, 59, "2026-10-19 19:29:32"], // energy/2021/consumption_based_energy__kulionis__2021
    [7427, 59, "2026-10-19 19:37:20"], // biodiversity/2022/rhino_populations__afrsg__and__other_sources__2022
    [7428, 59, "2026-10-19 19:42:37"], // agriculture/2021/long_term_land_use__taylor_and_rising
    [7429, 59, "2026-10-19 19:27:24"], // economics/2018/global_preferences_survey__gps__falk__becker__dohmen__enke__huffman__and_sunde__2018
    [7430, 59, "2026-10-19 19:41:50"], // food/2019/global_fish_catch_by_end_use__fishstat_via_seaaroundus
    [7431, 59, "2026-10-19 19:29:25"], // bank_of_england/2020-01-21/a_millennium_of_macroeconomic_data__bank_of_england__2016
    [7432, 59, "2026-10-19 19:28:55"], // technology/2019/daily_hours_spent_with_digital_media_per_adult_user__us__bond_internet_trends__2019
    [7433, 59, "2026-10-19 19:31:38"], // plastic_pollution/2019/missing_plastic_budget__lebreton_et_al__2019
    [7434, 59, "2026-10-19 19:34:53"], // agriculture/2014/excess_fertilizers__west_et_al__2014
    [7435, 59, "2026-06-03 08:52:01"], // agriculture/2017/livestock_counts__hyde_and_fao__2017
    [7436, 59, "2026-10-19 19:32:34"], // economics/2017/gdp_in_england__using_boe__2017
    [7437, 59, "2026-10-19 19:35:41"], // health/2017/absolute_deaths_from_ambient_pm2_5_air_pollution__state_of_global_air
    [7438, 59, "2026-10-19 19:26:33"], // health/2021/lead_blood_concentrations_in_usa__us_cdc
    [7439, 59, "2026-10-19 19:30:28"], // health/2020/wellcome_global_monitor_2020__covid_19__trust_questions
    [7440, 59, "2026-10-19 19:32:39"], // smoking/2012/smoking_prevalence_and_cigarette_consumption__ihme__ghdx__2012
    [7441, 59, "2026-10-19 19:27:51"], // emissions/2021/ghg_emissions_from_food__crippa_et_al__2021
    [7442, 59, "2026-06-03 08:51:14"], // food/2018/global_meat_projections_to_2050__fao
    [7443, 59, "2026-10-19 19:35:01"], // health/2017-04-10/health_coverage__ilo__2014
    [7444, 59, "2026-10-19 19:32:53"], // food/2018/environmental_impact_of_milks__poore_and_nemecek__2018
    [7445, 59, "2026-10-19 19:26:38"], // food/2021/global_hunger_index__2021
    [7446, 59, "2026-10-19 19:30:19"], // labor/2017/gender_wage_gap__oecd__2017
    [7447, 59, "2026-10-19 19:35:54"], // emissions/2019/deforestation_emissions_embedded_in_trade__pendrill_et_al__2019
    [7448, 59, "2026-10-19 19:27:25"], // food/2016/meat_conversion_efficiencies__alexander_et_al__2016
    [7449, 59, "2026-10-19 19:41:57"], // energy/2017/renewable_investment_as_pct_of_gdp__bnep_and_world_bank
    [7450, 59, "2026-10-19 19:27:28"], // energy/2020/deaths_per_twh_energy_production
    [7451, 52, "2026-07-30 00:54:47"], // agriculture/2017/water_withdrawals_and_consumption__aquastat
    [7452, 59, "2026-10-19 19:29:03"], // trade/2018-03-19/value_of_global_merchandise_imports_and_exports__fouquin_and_hugot__cepii_2016__national_data
    [7453, 59, "2026-10-19 19:32:29"], // journalism/2022/world_press_freedom_index__reporters_sans_frontieres__2022
    [7454, 52, "2026-10-25 20:30:21"], // emissions/2026-03-05/gdp_and_co2_decoupling
    [7455, 62, "2026-06-19 18:24:46"], // emissions/2026-02-11/emissions_by_custom_sector
    [7456, 62, "2026-06-19 18:24:47"], // emissions/2026-03-04/emissions_by_custom_sector
    [7457, 59, "2026-10-19 19:42:00"], // education/2018-02-09/male_to_female_ratio_high_school_courses_in_usa__goldin_et_al
    [7458, 59, "2026-10-19 19:28:15"], // health/2017-09-11/year_of_smallpox_eradication_by_country__who__1988
    [7459, 59, "2026-10-19 19:32:24"], // energy/2017-10-18/long_term_per_capita_fossil_fuels__owid_based_on_un__gapminder__bp__etemad__and__luciana
    [7460, 59, "2026-10-19 19:31:11"], // violence/2017-11-28/sexual_violence__unicef__2017
    [7461, 59, "2026-06-03 08:51:38"], // agriculture/2017-08-10/forestry_area__fao__2017
    [7462, 59, "2026-10-19 19:25:55"], // labor/2017-09-27/incidence_of_child_labor__england__italy__us__world__cunningham_and_viazzo__1996__and_others
    [7463, 52, "2026-07-30 00:46:40"], // biodiversity/2022-12-07/eu_wild_bird_populations__eurostat__2022
    [7464, 59, "2026-10-19 19:32:42"], // forests/2020-12-31/indonesian_deforestation_drivers__austin_et_al__2019
    [7465, 59, "2026-10-19 19:32:23"], // human_rights/2020/human_rights_protection__fariss_et_al__2020
    [7466, 59, "2026-10-19 19:27:33"], // poverty_inequality/2021-02-01/reconstruction_of_historical_global_extreme_poverty_rates__1820_2017__roser_and_hasell__2021__and_world_bank__2020
    [7467, 59, "2026-10-19 19:27:34"], // education/2017-11-28/corporal_punishment_in_schools__longitudinal_evidence_from_ethiopia__india__peru_and_vietnam__unicef_2015
    [7468, 59, "2026-10-19 19:31:15"], // food/2017/coefficient_of_variation__cv__in_caloric_intake
    [7469, 59, "2026-10-19 19:32:56"], // labor/2017-04-22/labor_force_participation_rates_of_men_age_65_and_over_in_the_us__owid_based_on_short__2002__and_oecd
    [7470, 59, "2026-10-19 19:33:00"], // labor/2017-03-21/us_female_labor_force_participation_1890_2005__olivetti__2013
    [7471, 59, "2026-10-19 19:29:16"], // energy/2017-06-19/solar_pv_systems_costs__barbose__and__darghouth__2016
    [7472, 59, "2026-10-19 19:41:37"], // violence/2017-12-05/child_violence__ending_violence_in_childhood_report__2017
    [7473, 59, "2026-10-19 19:35:15"], // economics/2019-06-26/firms_with_financial_constraints__world_bank_enterprise_survey__2019
    [7474, 59, "2026-10-19 19:35:40"], // labor/2019-11-04/job_search_methods_us__pew_research_center__2015
    [7475, 59, "2026-10-19 19:30:11"], // smoking/2017/smoking_cigarette_sales__international_smoking_statistics__2017
    [7476, 59, "2026-10-19 19:32:48"], // health/2018-04-27/alcohol_expenditure_in_the_usa_long_term__usda__2018
    [7477, 59, "2026-10-19 19:31:58"], // economics/2019-09-04/global_revenue_statistics_database__oecd__2018
    [7478, 59, "2026-10-19 19:41:53"], // health/2017-07-23/prevalence_of_vitamin_a_deficiency_in_children__who__2017
    [7479, 59, "2026-10-19 19:33:02"], // biodiversity/2022-12-12/drivers_of_recovery_in_european_bird_species__zsl__2022
    [7480, 59, "2026-10-19 19:37:29"], // food/2020-02-05/share_of_food_lost_by_food_type_and_region__fao__2019
    [7481, 59, "2026-10-19 19:27:17"], // tourism/2019/tourism_data_by_world_region__unwto__2019
    [7482, 59, "2026-10-19 19:28:52"], // forests/2020-11-10/tropical_deforestation_by_country_or_region__pendrill_et_al__2019
    [7483, 59, "2026-10-19 19:33:31"], // ggdc/2017-08-03/share_of_industry_in_gdp_at_constant_2005_prices__ggdc__split
    [7484, 59, "2026-10-19 19:33:27"], // working_hours/2017-04-14/home_production_working_hours_per_week_in_the_us__by_demographic_group__ramey__2009__split
    [7485, 59, "2026-10-19 19:26:40"], // plastic_waste/2022-09-01/ocean_waste_by_item
    [7486, 59, "2026-10-19 19:27:14"], // economics/2016-12-15/oecd__consumption_tax_trends_2016
    [7487, 59, "2026-10-19 19:31:51"], // health/2017/death_rate_by_age_group_england_and_wales__ons
    [7488, 59, "2026-10-19 19:26:22"], // biodiversity/2020-12-01/change_in_marine_mammal_populations__duarte_et_al__2020
    [7489, 59, "2026-10-19 19:32:38"], // emissions/2021-01-28/carbon_opportunity_costs_by_food__searchinger_et_al__2018
    [7490, 59, "2026-10-19 19:25:53"], // energy/2017-10-01/lighting_efficiency_in_uk__owid_based_on_fouquet__and__pearson__2007
    [7491, 59, "2026-10-19 19:36:50"], // economics/2020-10-01/historical_estimates_of_number_of_people_living_at_different_income_thresholds_globally__owid_based_on_maddison_project_database_2020__gcip_and_van_zanden_et_al__2014
    [7492, 59, "2026-10-19 19:32:14"], // agriculture/2017-08-28/agri_environmental_indicators__energy__fao__2017
    [7493, 59, "2026-10-19 19:42:09"], // climate/2018-07-01/ozone_and_chlorine_projections_to_2100__scientific_assessment__2014
    [7494, 59, "2026-10-19 19:35:22"], // plastic_pollution/2021-04-30/plastic_pollution_by_top_50_rivers__meijer_et_al__2021
    [7495, 59, "2026-10-19 19:31:10"], // violence/2017-12-19/violent_discipline_in_the_us__us_general_social_survey__2017
    [7496, 59, "2026-10-19 19:31:34"], // poverty_inequality/2018-10-01/gini_index_around_1990_and_2015__povcal__2018__and_chartbook__2017
    [7497, 59, "2026-10-19 19:33:59"], // forests/2020-10-28/forest_transition_phase__pendrill_et_al__2019
    [7498, 59, "2026-10-19 19:25:56"], // health/2016-07-19/percentage_of_persons_without_health_insurance__council_of_economic_advisers_and_national_center_for_health_statistics
    [7499, 59, "2026-10-19 19:26:44"], // plastic_waste/2018-09-01/recycled_plastic_exports__brooks_et_al__2018
    [7500, 59, "2026-10-19 19:31:52"], // plastic_waste/2018-08-01/plastic_discarded__recycled__incinerated__geyer_et_al__2017
    [7501, 59, "2026-10-19 19:32:02"], // economics/2018-03-21/employment_and_gender_attitudes__pew_research_centre__2012
    [7502, 59, "2026-10-19 19:29:52"], // labor/2017-07-31/child_labor_in_us__long__1958
    [7503, 59, "2026-10-19 19:28:31"], // violence/2013/ethnographic_and_archaeological_evidence_on_violent_deaths
    [7504, 59, "2026-10-19 19:38:26"], // demography/2018/percentage_of_americans_living_alone__by_age__ipums
    [7505, 59, "2026-10-19 19:31:25"], // health/2021-11-29/clinical_trial_results_reporting_by_country__eu_ctr__dal_re_et_al__2021
    [7506, 59, "2026-10-19 19:29:09"], // economics/2018-12-03/gini_index_in_1980__1990__and__2015__gcip__2018
    [7507, 59, "2026-10-19 19:31:39"], // waste/2018-03-16/environment__municipal_waste__generation_and_treatment
    [7508, 59, "2026-10-19 19:27:32"], // education/2017-11-06/basic_reading_and_maths_skills__world_development_report__2018
    [7509, 59, "2026-10-19 19:28:48"], // health/2017-07-20/prevalence_of_weight_categories_in_females__ncdrisc__2017
    [7510, 59, "2026-10-19 19:42:15"], // health/2019-02-14/alcohol_consumption_by_type_since_1890__alexander__and__holmes__2017
    [7511, 59, "2026-10-19 19:30:07"], // health/2020-11-01/swedish_covid_19_deaths_comparison
    [7512, 59, "2026-10-19 19:34:51"], // working_hours/2018-06-28/new_estimates_of_hours_of_work_per_week__1900_1957__jones__1963
    [7513, 59, "2026-10-19 19:27:54"], // demography/2013-04-01/international_historical_statistics__births_per_1_000__brian_mitchell__2013
    [7514, 59, "2026-10-19 19:33:01"], // economics/2019-09-04/corporate_tax_revenue__ictd_unu_wider_grd__2019
    [7515, 59, "2026-10-19 19:31:06"], // health/2019-09-01/relative_change_in_maternal_mortality_ratio__world_bank
    [7516, 59, "2026-10-19 19:29:05"], // biodiversity/2021-04-23/caribbean_reefs_with_acropora_corals_present__cramer_et_al__2020
    [7517, 59, "2026-10-19 19:31:12"], // economics/2018-09-18/extreme_poverty_share_to_2030__crespo_cuaresma__2018
    [7518, 59, "2026-10-19 19:31:55"], // energy/2020-09-11/energy_efficiency_by_passenger_mode_in_usa__bts
    [7519, 59, "2026-10-19 19:41:48"], // health/2021-11-29/randomized_controlled_trials_published_in_high_impact_medical_journals
    [7520, 59, "2026-10-19 19:38:39"], // biodiversity/2021-06-01/fish_discards__un_fao
    [7521, 59, "2026-10-19 19:30:04"], // demography/2017-09-15/us_opinion_on_wives_working_1936_1998__owid_compilation
    [7522, 59, "2026-10-19 19:26:03"], // economics/2017/genuine_saving_estimates__blum_ducoing_mclaughlin__2017
    [7523, 59, "2026-10-19 19:35:50"], // climate/2018-11-07/economic_losses_from_disasters_as_a_share_of_gdp__pielke__2018
    [7524, 59, "2026-10-19 19:32:56"], // agriculture/2016-01-01/half_index__land_use__alexander_et_al__2016
    [7525, 59, "2026-10-19 19:31:21"], // economics/2018-06-02/gender_wage_gap__assigning_zeros_for_no_work
    [7526, 59, "2026-10-19 19:31:45"], // economics/2017-08-25/output_of_key_industries_in_england__using_bank_of_england__2017
    [7527, 59, "2026-10-19 19:29:17"], // health/2018-03-24/drinking_habits_in_great_britain__uk_ons
    [7528, 59, "2026-10-19 19:29:46"], // energy/2017-08-01/hubberts_peak__cavallo__and__eia
    [7529, 59, "2026-10-19 19:33:18"], // labor/2017/female_labor_force_participation_rate__owid__2017
    [7530, 59, "2026-10-19 19:34:03"], // health/2018-02-07/deaths_from_smallpox_per_million_population__edwardes__1902
    [7531, 59, "2026-10-19 19:35:19"], // transport/2017-07-11/non_commercial_flight_distance_records__wikipedia
    [7532, 59, "2026-10-19 19:33:53"], // poverty_inequality/2021-01-27/top_marginal_income_tax_rate__world_inequality_report__2018
    [7533, 59, "2026-10-19 19:28:42"], // demography/2018-01-31/number_of_deaths_in_england_and_wales_by_age__ons
    [7534, 59, "2026-10-19 19:35:14"], // labor/2018/average_effective_age_of_retirement__by_gender__oecd__2018
    [7535, 59, "2026-10-19 19:27:55"], // biodiversity/2010/whale_populations__pershing_et_al__2010
    [7536, 59, "2026-10-19 19:28:17"], // economics/2017-10-01/wealth_per_capita_by_component_for_various_country_groupings__world_bank__2017
    [7537, 59, "2026-10-19 19:27:27"], // demography/2018-03-21/historical_gender_equality_index__how_was_life__2014
    [7538, 59, "2026-10-19 19:26:09"], // agriculture/2017/global_freshwater_use_since_1900__igb
    [7539, 62, "2026-11-09 17:32:24"], // journalism/2022-03-08/press_freedom__freedom_house__2017
    [7540, 59, "2026-10-19 19:33:00"], // economics/2018-03-22/womens_economic_opportunity_2012__economist_intelligence_unit__2012
    [7541, 59, "2026-10-19 19:27:02"], // demography/2017-06-01/crude_birth_and_death_rates__per_1_000__england_and_wales_1541_2015__wrigley_and_schofield__mitchell__uk_ons
    [7542, 59, "2026-10-19 19:33:49"], // labor/2017-09-27/child_labor__world_1950_1995__basu__1999
    [7543, 59, "2026-10-19 19:32:11"], // health/2021-09-01/lead_concentrations_in_paint__ipen__2021
    [7544, 59, "2026-10-19 19:31:40"], // health/2018-04-17/alcohol_consumption_in_usa_since_1850__niaaa
    [7545, 59, "2026-10-19 19:36:52"], // food/2021/environmental_impacts_of_seafood__gephart_et_al__2021
    [7546, 59, "2026-10-19 19:43:23"], // economics/2017-05-12/swedish_historical_national_accounts__schon_and_krantz__2007__2012__2015
    [7547, 59, "2026-10-19 19:38:46"], // working_hours/2017-09-19/female_to_male_ratio_of_time_devoted_to_unpaid_care_work__oecd__2014__split
    [7548, 59, "2026-10-19 19:35:53"], // democracy/2017-09-24/trust__eurostat
    [7549, 59, "2026-10-19 19:38:44"], // violence/2017-09-29/violent_discipline__unicef__2017
    [7550, 59, "2026-10-19 19:29:08"], // energy/2017-07-17/public_support_and_opposition_to_nuclear_energy__ipsos_mori__2011
    [7551, 59, "2026-10-19 19:28:49"], // economics/2016-09-22/tax_composition__todaro_and_smith__2014
    [7552, 59, "2026-10-19 19:25:51"], // trade/2018-03-19/share_of_world_merchandise_trade_by_type_of_trade__fouquin_and_hugot__cepii_2016__dyadic_data
    [7553, 59, "2026-10-19 19:33:41"], // education/2016-06-29/oecd__education_statistics__2017
    [7554, 59, "2026-10-19 19:35:23"], // climate/2018-09-20/wildfire_data_in_the_us__nifc
    [7555, 59, "2026-10-19 19:27:05"], // labor/2017-09-27/child_labor_uk__historic__cunningham__h__and_viazzo__p_p__1996
    [7556, 59, "2026-10-19 19:34:06"], // demography/2020-10-01/labour_force_dependency_ratio__iiasc
    [7557, 59, "2026-10-19 19:28:07"], // education/2018-05-16/literacy_rate__pct_of_total_respondents__dhs_surveys
    [7558, 59, "2026-10-19 19:29:12"], // health/2019-11-11/streptococcus_caused_deaths_in_children_under_5__wahl__2018
    [7559, 59, "2026-10-19 19:38:37"], // climate/2022-09-10/young_people_opinions_climate_change__hickman_et_al__2021
    [7560, 59, "2026-10-19 19:32:32"], // agriculture/2017-08-10/projections_of_peak_agricultural_land__fao__2006__oecd__2012__mea__2005
    [7561, 59, "2026-10-19 19:35:36"], // health/2018-03-15/number_and_percentage_of_current_smokers__by_sex__american_lung_association__2011
    [7562, 59, "2026-06-03 08:53:03"], // artificial_intelligence/2022-12-01/ai_index_report__2022
    [7563, 59, "2026-10-19 19:33:39"], // biodiversity/2022-12-14/rhino_poaching_rates__afrsg__2019
    [7564, 59, "2026-10-19 19:29:50"], // economics/2018-02-22/labor_productivity_per_hour__hill__thomas__dimsdale__2016__bank_of_england
    [7565, 59, "2026-10-19 19:32:39"], // economics/2016-09-21/revenue_shares_from_tax__flora__1983__and_ictd__2016
    [7566, 59, "2026-10-19 19:34:51"], // economics/2016-09-20/tax_revenue__piketty__2014
    [7567, 59, "2026-10-19 19:27:08"], // health/2011/air_pollution_by_city__fouquet_and_dpcc__2011
    [7568, 59, "2026-10-19 19:42:04"], // health/2017-11-15/health_insurance_coverage__us__us_current_population_survey__2014
    [7569, 59, "2026-10-19 19:30:30"], // emissions/2018/emissions_intensity__and__value_added_by_sector__linus_et_al
    [7570, 59, "2026-10-19 19:32:19"], // working_hours/2017-09-19/time_spent_on_domestic_work__un__2017__and_oecd__2014
    [7571, 59, "2026-10-19 19:29:43"], // energy/2017-10-16/oil_production__etemad__and__luciana
    [7572, 59, "2026-10-19 19:29:27"], // agriculture/2021/agricultural_total_factor_productivity__usda
    [7573, 59, "2026-10-19 19:27:16"], // agriculture/2016-01-01/farm_size_distribution__lowder_et_al__2016
    [7574, 59, "2026-10-19 19:43:24"], // economics/2017-10-01/relative_wages_of_craftsmen_to_labourers__1200_2000__clark__2005
    [7575, 59, "2026-10-19 19:32:15"], // labor/2017-09-27/child_labor__world_ilo__ilo__2017
    [7576, 59, "2026-10-19 19:32:47"], // poverty_inequality/2020/reconstruction_of_historical_poverty_trends_by_country__1820_2017__owid_based_on_maddison_project_database_2020_and_van_zanden_et_al__2014
    [7577, 59, "2026-10-19 19:30:25"], // climate/2018-04-06/ozone_depletion_impacts_on_skin_cancer_incidence__slaper_et_al__1996
    [7578, 59, "2026-10-19 19:31:07"], // health/2017-06-15/perceptions_of_spending_on_health_expenditure__ipsos__2016
    [7579, 59, "2026-10-19 19:32:39"], // working_hours/2018-08-13/length_of_the_workday_in_1880__atack_and_bateman__1992
    [7580, 59, "2026-10-19 19:25:51"], // economics/2017-04-16/real_gdp_per_capita__london_and_delhi__owid
    [7581, 59, "2026-10-19 19:32:58"], // emissions/2017/emissions_air_pollutants_over_long_term__defra__and__epa
    [7582, 59, "2026-10-19 19:29:18"], // economics/2019-04-04/share_of_women_in_top_income_groups__atkinson__casarico__and__voitchovsky__2018
    [7583, 59, "2026-10-19 19:28:11"], // plastic_waste/2018-08-01/plastic_imports_by_china__and__impact_of_ban__brooks_et_al__2018
    [7584, 59, "2026-10-19 19:30:09"], // climate/2017-04-22/weather_fatality_rates_in_the_us__owid_based_on_noaa_and_lopez_holle_and_population_data
    [7585, 59, "2026-10-19 19:27:11"], // economics/2017-08-25/output_of_key_services_sectors_in_england__using_bank_of_england__2017
    [7586, 59, "2026-10-19 19:38:28"], // economics/2016-09-22/top_marginal_income_tax_rate__reynolds__2008
    [7587, 59, "2026-10-19 19:36:34"], // economics/2017-10-01/wealth_per_capita_by_component_by_country__world_bank__2017
    [7588, 59, "2026-10-19 19:29:22"], // economics/2018-05-07/share_of_people_who_report_having_intentions_to_start_business__global_entrepreneurship_monitor
    [7589, 59, "2026-10-19 19:29:13"], // geography/2018-04-15/terrain_ruggedness_index__nunn_and_puga__2012
    [7590, 59, "2026-10-19 19:36:03"], // energy/2017-08-08/long_term_energy_transitions__energy_history__harvard__2016
    [7591, 59, "2026-10-19 19:33:54"], // climate/2018-04-05/parties_to_montreal_protocol__unep__2023
    [7592, 59, "2026-10-19 19:35:27"], // working_hours/2018-08-14/length_of_the_work_day__from_1890s_to_1991__costa__2000
    [7593, 59, "2026-10-19 19:33:05"], // food/2020-02-22/calories_lost_by_food_group_and_region__wri__2013
    [7594, 59, "2026-10-19 19:26:54"], // technology/2018-01-30/patents_awarded_in_england__scotland_and_wales__bottomley
    [7595, 59, "2026-10-19 19:32:19"], // happiness/2017-04-25/life_satisfaction__eurobarometer__2017
    [7596, 59, "2026-10-19 19:37:57"], // biodiversity/2021-06-01/north_atlantic_cod_catch__schijns_et_al__2021
    [7597, 59, "2026-10-19 19:32:01"], // food/2018/food_miles_by_transport_method__poore_and_nemecek__2018
    [7598, 59, "2026-10-19 19:28:54"], // energy/2017-10-06/coal_production__the_shift_project
    [7599, 59, "2026-10-19 19:30:02"], // labor/2017/womens_weekly_earnings__bureau_of_labor_statistics__2017
    [7600, 59, "2026-10-19 19:27:20"], // agriculture/2021-06-01/global_agricultural_productivity
    [7601, 59, "2026-10-19 19:32:13"], // food/2018-01-25/meat_consumption_in_eu28__oecd__2018
    [7602, 59, "2026-10-19 19:33:02"], // health/2016-01-01/health_insurance_coverage__tanzi__and__schuknecht__2000__split
    [7603, 59, "2026-10-19 19:27:29"], // agriculture/2014-01-01/nitrogen_efficiency__lassaletta_et_al__2014
    [7604, 59, "2026-10-19 19:32:52"], // agriculture/2016-01-01/average_farm_size__lowder_et_al__2016
    [7605, 59, "2026-10-19 19:37:38"], // food/2022-03-15/ukraine_russia_contribution_to_global_food
    [7606, 59, "2026-10-19 19:35:39"], // plastic_pollution/2018/plastic_bag_substitute_comparisons__danish_epa__2018
    [7607, 59, "2026-10-19 19:32:35"], // agriculture/2017-07-01/land_under_cereal_production_index__world_bank__2017
    [7608, 59, "2026-10-19 19:31:48"], // working_hours/2020-09-14/working_hours__bick_et_al__2019
    [7609, 59, "2026-10-19 19:32:11"], // oecd/2023-03-01/oecd__trust_in_government
    [7610, 59, "2026-10-19 19:29:07"], // plastic_waste/2017/plastic_waste_generation_by_country__owid_based_on_jambeck_et_al__and__world_bank
    [7611, 59, "2026-10-19 19:31:14"], // economics/2017/productivity__level_of_gdp_per_capita_and_productivity
    [7612, 59, "2026-10-19 19:36:33"], // health/2017-11-11/antibiotic_use_in_livestock_2030__boeckel_et_al__2017
    [7613, 59, "2026-10-19 19:31:37"], // health/2019-09-18/annual_deaths_averted_by_pcv13__chen_et_al__the_lancet_global_health__2019
    [7614, 59, "2026-10-19 19:28:49"], // health/2017-07-23/prevalence_of_vitamin_a_deficiency_in_pregnant_women__who__2009
    [7615, 59, "2026-10-19 19:35:02"], // energy/2017-05-01/death_rate_from_energy_production__markandya__and__wilkinson__2007
    [7616, 59, "2026-10-19 19:33:44"], // war/2022-09-05/biological_and_chemical_weapons_proliferation__owid_based_on_arms_control_association__2022__nuclear_threat_initiative__2022__center_for_nonproliferation_studies__2008__and_the_un__2022
    [7617, 59, "2026-10-19 19:42:23"], // climate/2018-03-21/economic_impacts_of_1_5c__pretis_et_al
    [7618, 59, "2026-10-19 19:26:01"], // agriculture/2017-07-01/cereal_yield_index__world_bank__2017__and__owid
    [7619, 59, "2026-10-19 19:26:59"], // biodiversity/2021-03-23/wildlife_trade__scheffers_et_al__2019
    [7620, 59, "2026-10-19 19:29:20"], // poverty_inequality/2022-11-01/inequality_among_world_citizens__bourguignon_and_morrisson__2002
    [7621, 59, "2026-10-19 19:29:57"], // economics/2020-08-27/gdp_growth_from_previous_year__2020_q2__eurostat__oecd__national_sources
    [7622, 59, "2026-10-19 19:37:18"], // demography/2018-11-19/infant_mortality_rates_in_uk__ons__2018
    [7623, 59, "2026-10-19 19:38:20"], // health/2022-02-21/estimated_malaria_deaths
    [7624, 59, "2026-10-19 19:35:51"], // health/2019-02-14/alcohol_consumption_since_1890__alexander__and__holmes__2017
    [7625, 59, "2026-10-19 19:27:53"], // demography/2013-04-01/international_historical_statistics__deaths_per_1_000__brian_mitchell__2013
    [7626, 59, "2026-10-19 19:32:53"], // labor/2017-10-17/incidence_of_managerial_or_professional_jobs_and_collective_bargaining_by_gender__blau_and_kahn__2017
    [7627, 59, "2026-10-19 19:34:11"], // education/2018-08-08/relative_earnings_of_adults__by_educational_attainment__education_at_a_glance_2017__oecd_indicators__2017
    [7628, 59, "2026-10-19 19:41:57"], // emissions/2021/ghg_emissions_from_food_by_life_cycle_stage__crippa_et_al__2021
    [7629, 59, "2026-10-19 19:35:03"], // climate/2017-12-04/ozone_concentration_stateofglobalair
    [7630, 59, "2026-10-19 19:30:34"], // labor/2017-10-17/unadjusted_female_male_hourly_wage_ratios_by_percentile__blau__kahn__2017
    [7631, 59, "2026-10-19 19:33:26"], // democracy/2022-04-19/government_transparency_index__hollyer_et_al__2014
    [7632, 59, "2026-10-19 19:33:15"], // trade/2018-03-14/difference_in_the_value_of_goods_exported_to_and_imported_by_the_us_for_2016__dots__2017
    [7633, 59, "2026-10-19 19:33:39"], // health/2022-09-26/seasonal_influenza_mortality__glamor__2019
    [7634, 59, "2026-10-19 19:26:21"], // emissions/2019/deforestation_in_trade__pendrill
    [7635, 59, "2026-10-19 19:30:40"], // trade/2018-03-19/distribution_of_bilateral_and_unilateral_trade_partnerships__fouquin_and_hugot__cepii_2016
    [7636, 59, "2026-10-19 19:32:04"], // economics/2020-10-01/historical_poverty_rates_by_region__owid_based_on_maddison_project_database_2020__van_zanden_et_al__2014__de_la_escosura__2012
    [7637, 59, "2026-10-19 19:38:42"], // culture/2009/books__buringh_and_van_zanden__2009
    [7638, 59, "2026-10-19 19:31:28"], // plastic_waste/2018-09-01/decomposition_times_of_marine_debris
    [7639, 59, "2026-10-19 19:29:53"], // demography/2019-04-17/missing_women_estimates__bongaarts__and__guilmoto__2015
    [7640, 59, "2026-10-19 19:38:23"], // human_rights/2021-06-14/laws_on_child_marriage__gender__institutions_and_development_database__gid_db__2019
    [7641, 59, "2026-10-19 19:25:58"], // plastic_waste/2018-08-01/plastic_importers_to_china__brooks_et_al__2018
    [7642, 59, "2026-10-19 19:32:36"], // working_hours/2018-06-07/the_allocation_of_time_over_five_decades__aguiar_and_hurst__2006
    [7643, 59, "2026-10-19 19:33:07"], // plastic_waste/2022-09-01/ocean_waste_global_top10
    [7644, 59, "2026-10-19 19:30:44"], // energy/2017-10-16/gas_production__etemad__and__luciana
    [7645, 59, "2026-10-19 19:28:22"], // labor/2017-05-17/child_labor_in_us__economic_history_association__2017
    [7646, 59, "2026-10-19 19:32:22"], // health/2018-05-07/health_provider_absence_rates__chaudhury__hammer__kremer__muralidharan__and_rogers__2006
    [7647, 59, "2026-10-19 19:32:58"], // health/2017-12-04/deaths_from_smalllpox_and_all_causes_in_london_1629_1902
    [7648, 59, "2026-06-03 08:50:11"], // biodiversity/2022-12-05/whale_catch__rocha_et_al__iwc
    [7649, 59, "2026-10-19 19:33:58"], // trade/2018-03-19/current_gdp__british_pounds__fouquin_and_hugot__cepii_2016
    [7650, 59, "2026-10-19 19:30:17"], // agriculture/2021-06-01/global_agricultural_production_by_farm_size__riccardi_et_al__2018
    [7651, 59, "2026-10-19 19:33:43"], // health/2022-04-01/polio_vaccine_costs_in_low_income_countries
    [7652, 59, "2026-10-19 19:37:15"], // health/2019-05-19/rotavirus_deaths_and_cases_in_under_5s__ihme__2018
    [7653, 59, "2026-10-19 19:42:44"], // economics/2018-11-01/gini_index_around_2000_and_2015__povcal_2018_and_chartbook_2017
    [7654, 59, "2026-06-03 08:51:35"], // agriculture/2017/population_fed_by_haber_bosch_fertilizers__fao__2017
    [7655, 59, "2026-10-19 19:27:03"], // economics/2016-09-20/government_revenue__wallis__2000
    [7656, 59, "2026-10-19 19:32:17"], // economics/2018-10-01/country_programmable_aid__cpa__from_2000_2019__oecd__2018
    [7657, 59, "2026-10-19 19:41:56"], // labor/2019-10-30/proportion_of_unemployed_using_specific_search_methods__bachmann_and_baumgarten__2013
    [7658, 59, "2026-06-03 08:49:28"], // biodiversity/2022-12-07/international_whaling_commissions_members_by_year__2022
    [7659, 52, "2026-07-30 00:42:19"], // health/2018-02-16/year_of_maternal_and_neonatal_tetanus__mnt__elimination__who_and_kiwanis__2018
    [7660, 59, "2026-10-19 19:32:40"], // energy/2020/coal_output_and_employment_in_uk__beis__2020
    [7661, 59, "2026-10-19 19:33:26"], // economics/2017/uk_nominal_wage_data__bank_of_england__2017
    [7662, 59, "2026-10-19 19:37:17"], // working_hours/2020-09-16/working_hours__oecd__2020
    [7663, 59, "2026-10-19 19:28:50"], // climate/2018-01-01/ozone_depleting_emissions_since_1960__scientific_assessment__2014
    [7664, 59, "2026-10-19 19:26:41"], // cdc/2024-01-01/drug_overdose_deaths_in_the_us__cdc_wonder
    [7665, 59, "2026-10-19 19:30:03"], // oecd/2018-02-20/air_pollutant_emissions__oecd
    [7666, 59, "2026-10-19 19:32:25"], // clio_infra/2017-09-09/clio_infra__biological_standards_of_living__baten_and_blum__2015
    [7667, 59, "2026-10-19 19:29:13"], // demography/2019-04-04/sex_ratio_at_birth_by_birth_order_in_s_korea__and__china__jiang_et_al__2017__and__nso_korea
    [7668, 59, "2026-06-03 08:52:05"], // clio_infra/2017-09-09/clio_infra__human_capital
    [7669, 59, "2026-10-19 19:28:06"], // air_quality/2018-01-01/air_pollution_sources_in_the_uk__defra
    [7670, 59, "2026-10-19 19:35:47"], // un_peacekeeping/2022-02-24/united_nations_peacekeeping
    [7671, 59, "2026-10-19 19:26:58"], // fisheries/2018-03-08/fishery_catch_breakdown__pauly_and_zeller__2016
    [7672, 59, "2026-10-19 19:27:39"], // unctad/2017-10-12/number_of_parties_to_multilateral_environmental_agreements__unctad
    [7673, 59, "2026-10-19 19:32:15"], // technology/2017-11-30/usa_patents_granted__us_patent__and__trademark_office
    [7674, 59, "2026-10-19 19:30:20"], // cdc/2018-02-01/_20th_century_deaths_in_us__cdc
    [7675, 59, "2026-10-19 19:35:56"], // biodiversity/2022-12-12/uk_butterfly_populations__uk_ons
    [7676, 59, "2026-10-19 19:28:32"], // bank_of_england/2017-08-25/output_of_key_industrial_sectors_in_england__bank_of_england__2017
    [7677, 59, "2026-10-19 19:32:44"], // worldbank_wdi/2017-11-14/world_bank_se4all_database__energy_efficiency
    [7678, 59, "2026-10-19 19:33:47"], // forests/2020-11-15/drivers_of_forest_loss_in_brazil_legal_amazon__tyukavina_et_al__2017
    [7679, 59, "2026-10-19 19:31:34"], // tax/2016-09-21/tax_composition__arroyo_abad__and_p__lindert__2016
    [7680, 59, "2026-10-19 19:30:45"], // labor/2016-02-18/child_labor_italy__historic__toniolo__g__and__vecchi__g__2007
    [7681, 59, "2026-10-19 19:33:38"], // climate/2018-01-01/economic_impacts_of_2c__pretis_et_al__2018
    [7682, 59, "2026-10-19 19:36:04"], // energy/2017-06-26/long_term_energy_transition_in_europe__gales_et_al__2007
    [7683, 59, "2026-10-19 19:32:00"], // archaeology/2020-12-11/archaeological_land_use__stephens_et_al__2019
    [7684, 59, "2026-10-19 19:38:32"], // aviation_safety_network/2019-01-10/aviation_accidents_and_fatalities_by_flight_phase__asn__2019
    [7685, 59, "2026-10-19 19:42:29"], // transport/2021-01-01/european_vehicle_passenger_sales__icct__2021
    [7686, 59, "2026-10-19 19:28:05"], // plastic_waste/2021-01-01/ocean_waste_items_by_region
    [7687, 59, "2026-10-19 19:35:26"], // forests/2020-11-10/deforestation_by_commodity__pendrill_et_al__2019
    [7688, 59, "2026-10-19 19:28:20"], // trade/2018-03-19/split_of_exports_to_different_country_groups__owid_calculations_based_on_fouquin_and_hugot__cepii_2016__dyadic_data
    [7689, 59, "2026-10-19 19:35:42"], // health/2017-07-24/hidden_hunger_index_in_pre_school_children__muthayya_et_al__2013
    [7690, 59, "2026-06-03 08:53:09"], // fao/2017-01-01/fao_2030_50_projections_of_arable_land__fao__2017
    [7691, 59, "2026-10-19 19:38:21"], // health/2018-04-19/mental_health_as_risk_factor_for_substance_use__swendsen_et_al__2010
    [7692, 59, "2026-10-19 19:37:23"], // news/2017-06-30/newsworthiness_of_disasters_by_disaster_type_and_region__eisensee_and_stromberg__2007
    [7693, 59, "2026-10-19 19:32:18"], // fisheries/2021-01-01/fish_catch_in_the_uk__thurstan_et_al__2009
    [7694, 59, "2026-10-19 19:26:40"], // energy/2021-01-01/coal_phase_out__ppca__beyondcoal_and_other_sources
    [7695, 59, "2026-10-19 19:32:50"], // biodiversity/2021-09-29/marine_protected_areas__wdpa
    [7696, 59, "2026-10-19 19:27:19"], // eat_lancet/2021-06-07/eat_lancet_diet_composition__grams_per_capita_per_day
    [7697, 59, "2026-10-19 19:32:19"], // corruption/2016-10-13/diplomatic_parking_violations__fisman_and_miguel__2007__split
    [7698, 59, "2026-10-19 19:37:19"], // agriculture/2021-01-11/soil_lifespans__evans_et_al__2020
    [7699, 59, "2026-06-03 08:52:09"], // fao/2021-07-30/employment_in_fisheries_and_aquaculture__un_fao__2021
    [7700, 59, "2026-10-19 19:28:53"], // usda_nass/2021-01-01/long_term_corn_production_and_yield_in_the_us__us_census_bureau__usda
    [7701, 59, "2026-10-19 19:42:20"], // trade/2018-07-20/world_trade__upper_bound__pct_of_gdp__estevadeordal__frantz__and_taylor__2003__split
    [7702, 59, "2026-10-19 19:27:26"], // oecd/2015-08-18/transport_and_communication_costs__oecd_economic_outlook__2007
    [7703, 59, "2026-10-19 19:34:49"], // climate/2021-04-13/coral_bleaching_events_by_enso_phase__hughes_et_al__2018
    [7704, 59, "2026-10-19 19:29:23"], // working_hours/2020-11-12/working_hours_by_income__bick_et_al__2018
    [7705, 52, "2026-07-30 00:41:48"], // oecd/2020-11-05/time_use_across_activities__oecd_gender_data__2020
    [7706, 59, "2026-06-03 08:54:51"], // urbanization/2026-02-01/ghsl_stats_in_the_city
    [7707, 59, "2026-10-19 19:27:22"], // health/2017-08-01/us_maternal_mortality_and_flfp_index__owid__2017
    [7708, 59, "2026-10-19 19:32:32"], // education/2018-02-20/unesco_metadata_on_literacy__uis__2017
    [7709, 59, "2026-10-19 19:35:46"], // waste/2018-02-15/waste_production_and_management
    [7710, 59, "2026-10-19 19:30:06"], // working_hours/2018-08-24/long_run_time_use_in_norway__by_sex__norway_statistics
    [7711, 59, "2026-06-03 08:52:45"], // biodiversity/2022-12-05/whale_catch_by_decade__rocha_et_al__and__iwc
    [7712, 59, "2026-10-19 19:32:16"], // plastic_waste/2017-11-22/plastic_waste__jambeck_et_al__2015
    [7713, 59, "2026-10-19 19:34:10"], // working_hours/2017-01-01/female_weekly_hours_worked__oecd__2017
    [7714, 59, "2026-10-19 19:37:35"], // poverty_inequality/2018-02-27/gini_coefficient__equivalized_income_after_tax_and_transfers__chartbook_of_economic_inequality__2017
    [7715, 59, "2026-10-19 19:41:35"], // oecd/2017-10-01/labour_cost_ratio__45_54_year_old_population__2009__oecd__2012
    [7716, 59, "2026-10-19 19:35:13"], // health/2018-01-01/prevalence_of_alcohol_drinking_in_the_usa__cdc
    [7717, 59, "2026-10-19 19:37:31"], // trade/2015-07-07/international_historical_statistics__european_trade__brian_mitchell__2015
    [7718, 59, "2026-10-19 19:31:19"], // transport/2018-03-07/german_road_deaths_and_accidents__destatis
    [7719, 59, "2026-10-19 19:32:13"], // biodiversity/2018-11-16/biomass_and_taxa_abundance__bar_on_et_al__2018
    [7720, 59, "2026-10-19 19:30:48"], // crime/2017-10-24/violent_victimization__us_bureau_of_justice_statistics__2017
    [7721, 59, "2026-10-19 19:31:54"], // health/2018-05-13/smallpox_cases_reported_and_revised__fenner_et_al__1988
    [7722, 59, "2026-10-19 19:32:50"], // agriculture/2018-01-16/agricultural_policy_support__agrimonitor__2017
    [7723, 59, "2026-10-19 19:35:34"], // plastic_waste/2018-01-01/surface_ocean_plastic_by_mass__eriksen_et_al__2014
    [7724, 59, "2026-10-19 19:29:22"], // energy/2021-01-01/number_of_people_with_and_without_energy_access__owid_based_on_world_bank__2021
    [7725, 59, "2026-10-19 19:28:25"], // plastic_waste/2018-01-01/plastic_waste_generation_by_country__owid_based_on_jambeck_et_al__and__world_bank
    [7726, 59, "2026-10-19 19:30:12"], // economics/2017-01-01/wealth__total__by_component_for_various_country_groupings__world_bank__2017
    [7727, 59, "2026-10-19 19:29:59"], // energy/2017-11-01/solid_fuel_use_for_cooking_by_region__bonjour_et_al__2013
    [7728, 59, "2026-10-19 19:38:45"], // trade/2015-12-09/intercontinental_trade__costa__palma_and_reis__2015
    [7729, 59, "2026-10-19 19:28:06"], // plastic_waste/2018-01-01/surface_ocean_plastic_by_particle_count__eriksen_et_al__2014
    [7730, 59, "2026-10-19 19:33:29"], // plastic_waste/2018-01-01/plastic_product_lifetime__production__waste_by_source__geyer_et_al__2017
    [7731, 59, "2026-10-19 19:28:22"], // demography/2019-11-15/percentage_of_adults_living_alone_in_the_us_and_canada__us_census_bureau__and__statistics_canada
    [7732, 59, "2026-10-19 19:32:51"], // oecd/2017-01-01/proportion_of_45_54_year_olds_with_tertiary_education_2009__oecd__2012
    [7733, 59, "2026-10-19 19:32:42"], // health/2018-04-22/depression_prevalence_by_education__oecd
    [7734, 59, "2026-10-19 19:26:18"], // health/2017-07-20/prevalence_of_weight_categories_in_males__ncdrisc__2017
    [7735, 59, "2026-10-19 19:41:32"], // health_expenditure/2017-11-15/health_expenditure_us_1929_2013_public__us_census_and_wdi__2013
    [7736, 59, "2026-10-19 19:29:37"], // labor/2017-11-01/lowest_paying_occupations__percent_female__nwlc__2014
    [7737, 59, "2026-10-19 19:33:46"], // health/2017-10-04/market_share_of_iodized_salt_in_european_countries__european_commission__2006
    [7738, 59, "2026-10-19 19:32:23"], // health/2018-05-12/smallpox_cases_by_country_1920_1977
    [7739, 59, "2026-10-19 19:41:33"], // health/2017-07-24/prevalence_of_zinc_deficiency__wessells_et_al__2012
    [7740, 59, "2026-10-19 19:31:36"], // health_expenditure/2017-11-15/health_expenditure_us_1929_2013_private__us_census_and_wdi__2013
    [7741, 59, "2026-10-19 19:35:38"], // happiness/2022-03-07/interpersonal_trust__general_social_survey__gss
    [7742, 59, "2026-10-19 19:27:15"], // economics/2018-03-21/inheritance_for_women__how_was_life__2014
    [7743, 59, "2026-10-19 19:31:23"], // happiness/2019-11-13/friends_and_family_support__oecd_based_on_gallup__2016
    [7744, 59, "2026-10-19 19:33:56"], // happiness/2017-11-29/clark__fleche__and__senik__happiness_inequality
    [7745, 59, "2026-10-19 19:27:57"], // agriculture/2017-01-01/fertilizer_use_per_hectare_of_land__fao__and__federico
    [7746, 59, "2026-10-19 19:26:57"], // food/2017-05-23/prevalence_of_undernourishment_in_developing_countries__fao__food_security_indicators__2017
    [7747, 59, "2026-10-19 19:35:59"], // fisheries/2021-01-01/trawling_by_region__amoroso_et_al__2018
    [7748, 59, "2026-06-03 08:50:01"], // biodiversity/2022-12-07/international_whaling_commission_status__iwc__2022
    [7749, 59, "2026-10-19 19:28:31"], // working_hours/2018-06-28/time_spent__participation_time__and_participation_rates__eurostat
    [7750, 59, "2026-10-19 19:29:14"], // trade/2018-02-06/total_merchandise_trade_as_share_of_gdp__fouquin_and_hugot__cepii_2016__split
    [7751, 59, "2026-10-19 19:31:15"], // trade/2018-03-02/total_merchandise_trade_as_a_share_of_gdp__oecd__2016__split
    [7752, 59, "2026-10-19 19:27:04"], // labor/2019-10-02/methods_used_by_employed_workers_to_find_their_current_jobs__pellizzari__2010
    [7753, 59, "2026-10-19 19:33:16"], // biodiversity/2021-02-26/global_wildlife_trade__harfoot_et_al__2018
    [7754, 59, "2026-10-19 19:30:33"], // oecd/2019-05-04/corporate_income_tax__cit__corporate_tax_statistics_database__ctsd__oecd__2019
    [7755, 59, "2026-10-19 19:32:16"], // oecd/2018-01-01/developmental_food_aid__oecd__2018
    [7756, 59, "2026-10-19 19:32:31"], // health/2021-11-29/clinical_trials_results_reporting__eu_ctr__dal_re__2021
    [7757, 59, "2026-10-19 19:29:54"], // trade/2018-03-14/total_merchandise_trade_as_share_of_gdp__dots__2017__split
    [7758, 59, "2026-10-19 19:33:06"], // working_hours/2020-10-13/working_hours__boe__2016
    [7759, 59, "2026-10-19 19:28:37"], // energy/2021-01-01/lead_petrol_banned
    [7760, 59, "2026-10-19 19:31:23"], // trade/2018-02-21/total_merchandise_trade_as_share_of_gdp__nber_united_nations_1962_2000__split
    [7761, 59, "2026-10-19 19:31:41"], // trade/2018-01-15/total_merchandise_trade_as_share_of_gdp__cow_v_4_0_national__2016__split
    [7762, 59, "2026-10-19 19:28:59"], // happiness/2021-05-25/gallup_world_poll__someone_to_help_you
    [7763, 59, "2026-10-19 19:38:13"], // health/2021-01-01/lead_blood_concentrations_in_lmic__ericson_et_al__2021
    [7764, 59, "2026-10-19 19:31:21"], // poverty_inequality/2018-09-17/extreme_poverty_2030_projections_by_ssp__crespo_et_al__2018
    [7765, 59, "2026-10-19 19:28:28"], // trade/2018-03-05/total_goods_trade_as_a_share_of_gdp__eurostat__2016__split
    [7766, 59, "2026-10-19 19:37:56"], // labor/2017-08-01/female_labor_force_participation_index__owid__2017__split
    [7767, 59, "2026-10-19 20:05:32"], // urbanization/2026-03-02/sdg_11_2_1
    [7768, 59, "2026-10-19 19:10:13"], // fasttrack/latest/stunting_rate_schneider
    [7769, 59, "2026-06-03 08:56:17"], // lis/2026-03-16/luxembourg_income_study
    [7770, 52, "2026-10-25 20:26:07"], // idmc/2026-01-19/internal_displacement
    [7771, 62, "2026-07-03 17:40:34"], // wid/2026-02-10/world_inequality_database
    [7772, 58, "2026-12-07 10:10:11"], // technology/2026-03-09/mobile_money
    [7773, 62, "2026-12-02 11:57:55"], // democracy/2026-03-17/vdem
    [7774, 79, "2026-11-23 23:15:07"], // democracy/2026-03-18/ert
    [7775, 79, "2026-11-23 23:15:19"], // happiness/2026-03-16/happiness
    [7776, 59, "2026-10-19 19:36:49"], // bls/2026-03-20/us_consumer_prices
    [7777, 51, "2026-12-08 16:47:16"], // democracy/2026-03-23/fh
    [7778, 62, "2026-11-24 17:08:15"], // unu_wider/2026-03-24/government_revenue_dataset
    [7779, 46, "2026-07-14 07:27:08"], // us_census_bureau/2026-03-24/datacenter_construction
    [7780, 58, "2026-07-07 07:06:17"], // artificial_intelligence/2026-01-30/mmlu
    [7781, 59, "2026-10-19 20:03:27"], // artificial_intelligence/2026-03-23/yougov_job_automation
    [7782, 59, "2026-10-19 20:05:18"], // artificial_intelligence/2026-03-23/yougov_robots
    [7783, 62, "2026-11-25 10:41:04"], // democracy/2026-03-27/bti
    [7784, 59, "2026-10-19 19:26:16"], // papers/2026-03-27/long_run_stunting
    [7785, 46, "2026-07-14 07:27:08"], // artificial_intelligence/2026-03-30/robotaxis
    [7786, 59, "2026-10-19 20:03:51"], // oecd/2026-04-01/government_at_a_glance
    [7787, 59, "2026-10-19 19:44:57"], // atus/2026-03-10/atus_time_spent_with
    [7788, 59, "2026-12-07 13:25:54"], // democracy/2026-04-02/lexical_index
    [7789, 59, "2026-06-03 08:54:46"], // artificial_intelligence/2026-04-02/nvidia_revenue
    [7790, 46, "2026-07-14 07:27:08"], // gallup/2026-04-03/ai_indicator
    [7791, 59, "2026-10-19 20:01:45"], // eurostat/2026-04-07/generative_ai_use
    [7792, 46, "2026-06-08 07:42:38"], // artificial_intelligence/2026-04-07/ai_diffusion_msft
    [7793, 59, "2026-10-19 19:45:25"], // aviation/2026-04-02/air_traffic
    [7794, 46, "2026-09-09 23:15:05"], // wb/2026-03-25/poverty_projections
    [7795, 59, "2026-06-03 09:31:55"], // wb/2026-03-24/world_bank_pip
    [7796, 52, "2026-07-30 01:52:38"], // animal_welfare/2026-04-16/chick_culling_laws
    [7797, 59, "2026-10-19 20:26:22"], // ifr/2026-04-10/robot_density
    [7798, 62, "2026-11-13 11:11:03"], // un/2026-04-08/child_labor_report
    [7799, 79, "2026-11-17 13:38:04"], // biodiversity/2026-04-16/cherry_blossom
    [7800, 59, "2026-10-19 20:06:03"], // gfs/2026-04-08/gfs_wave_two
    [7801, 59, "2026-10-19 20:03:14"], // imf/2026-04-22/world_economic_outlook
    [7802, 59, "2026-10-19 19:45:36"], // oecd/2026-04-23/income_distribution_database
    [7803, 58, "2026-12-07 10:10:12"], // artificial_intelligence/2026-04-20/ai_index
    [7804, 52, "2026-07-30 03:16:19"], // energy/2026-04-24/global_historical_electricity_scaling
    [7805, 52, "2026-10-25 20:29:58"], // energy/2026-04-24/electricity_mix
    [7806, 52, "2026-07-30 03:16:21"], // energy/2026-04-24/uk_historical_electricity
    [7807, 59, "2026-06-04 10:10:34"], // artificial_intelligence/2026-04-24/energy_ai
    [7808, 79, "2026-11-23 23:17:14"], // sipri/2026-04-27/military_expenditure
    [7809, 62, "2026-06-19 16:34:41"], // climate/2026-04-20/yearly_burned_area
    [7810, 59, "2026-06-03 10:04:47"], // animal_welfare/2026-04-28/eggs_and_hens_statistics
    [7811, 79, "2026-11-23 23:15:12"], // artificial_intelligence/2026-04-27/cset
    [7812, 59, "2026-10-19 20:49:52"], // emdat/2026-04-30/natural_disasters_global_by_deaths
    [7813, 59, "2026-10-19 20:49:54"], // emdat/2026-04-30/natural_disasters_impact
    [7814, 59, "2026-10-19 20:49:52"], // emdat/2026-04-30/natural_disasters_global_by_type
    [7815, 59, "2026-10-19 20:50:05"], // emdat/2026-04-30/natural_disasters
    [7816, 59, "2026-06-04 10:10:33"], // artificial_intelligence/2026-04-27/energy_ai
    [7817, 59, "2026-10-19 19:46:38"], // biodiversity/2024-10-30/fish_stocks
    [7818, 59, "2026-10-19 20:07:05"], // unece/2026-05-04/life_cycle_assessment_of_electricity
    [7819, 79, "2026-11-23 23:17:57"], // agriculture/2026-02-25/decoupling_food_production_and_land_use
    [7820, 79, "2026-11-23 23:17:58"], // agriculture/2026-02-20/decoupling_food_supply_and_land_use
    [7821, 52, "2026-10-25 20:26:21"], // energy/2026-05-05/primary_energy_consumption
    [7822, 52, "2026-07-30 03:07:26"], // energy/2026-05-05/fossil_fuels
    [7825, 59, "2026-10-19 20:07:34"], // child_labor/2026-05-08/child_labor_long_run
    [7826, 59, "2026-10-19 19:28:20"], // core_econ/2020-07-29/te_17_13_gov
    [7827, 59, "2026-10-19 19:33:33"], // core_econ/2018-09-21/te_7_1
    [7828, 59, "2026-10-19 19:33:08"], // core_econ/2019-03-06/figure_22_16_updated_democracy
    [7829, 59, "2026-10-19 19:42:48"], // core_econ/2020-07-29/figure_17_28_unemployment
    [7830, 59, "2026-10-19 19:33:23"], // core_econ/2019-03-01/te_13_19a_2_capital
    [7831, 59, "2026-10-19 19:31:22"], // core_econ/2019-02-02/figure_18_7_updated
    [7832, 59, "2026-10-19 19:32:16"], // core_econ/2020-07-24/te_13_3_unemployment
    [7833, 59, "2026-10-19 19:31:13"], // core_econ/2018-09-21/figure_3_21_2nd_version
    [7834, 59, "2026-10-19 19:31:54"], // core_econ/2019-05-05/te_17_19
    [7835, 59, "2026-10-19 19:32:08"], // core_econ/2019-05-02/te_1_6b
    [7836, 59, "2026-10-19 19:29:29"], // core_econ/2019-03-06/te_20_25b_gdp
    [7837, 59, "2026-10-19 19:33:27"], // core_econ/2019-05-06/espp_1_9
    [7838, 59, "2026-10-19 19:32:22"], // core_econ/2018-09-20/figure_4_9a
    [7839, 59, "2026-10-19 19:35:44"], // core_econ/2018-09-15/figure_2_18_a
    [7840, 59, "2026-10-19 19:37:14"], // core_econ/2020-07-25/te_13_20b
    [7841, 59, "2026-10-19 19:37:16"], // core_econ/2018-09-21/te_9_22
    [7842, 59, "2026-10-19 19:31:26"], // core_econ/2020-07-28/te_14_1_gov
    [7843, 59, "2026-10-19 19:27:31"], // core_econ/2019-03-06/figure_22_17_democracy
    [7844, 59, "2026-10-19 19:35:50"], // core_econ/2019-03-01/te_13_19a_2_consumption
    [7845, 59, "2026-10-19 19:30:37"], // core_econ/2019-05-05/figure_17_19_updated
    [7846, 59, "2026-10-19 19:25:54"], // core_econ/2019-03-01/figure_15_20_centralbank
    [7847, 59, "2026-10-19 19:31:22"], // core_econ/2020-07-25/te_13_20a
    [7848, 59, "2026-10-19 19:26:46"], // core_econ/2019-05-05/figure_17_21_updated
    [7849, 59, "2026-10-19 19:42:05"], // core_econ/2020-07-29/figure_17_28_interest_rate
    [7850, 59, "2026-10-19 19:34:18"], // core_econ/2019-07-10/te_19_30a_2
    [7851, 59, "2026-10-19 19:32:43"], // core_econ/2019-02-03/te_20_3
    [7852, 59, "2026-10-19 19:32:27"], // core_econ/2018-09-15/figure_2_10
    [7853, 59, "2026-10-19 19:27:50"], // core_econ/2020-07-17/figure_19_30c
    [7854, 59, "2026-10-19 19:42:10"], // core_econ/2020-07-29/te_17_16_cpi
    [7855, 59, "2026-10-19 19:29:44"], // core_econ/2020-07-29/owid_17_8_cpi
    [7856, 59, "2026-10-19 19:31:25"], // core_econ/2020-07-08/tesa_13_9b
    [7857, 59, "2026-10-19 19:27:35"], // core_econ/2019-03-06/te_20_25a_co2
    [7858, 59, "2026-10-19 19:33:28"], // core_econ/2019-02-03/owid_21_3
    [7859, 59, "2026-10-19 19:31:08"], // core_econ/2019-03-07/te_14_15
    [7860, 59, "2026-10-19 19:30:47"], // core_econ/2019-03-01/te_13_19b_2_capital
    [7861, 59, "2026-10-19 19:33:35"], // core_econ/2019-03-01/te_13_19b_2_consumption
    [7862, 59, "2026-10-19 19:27:53"], // core_econ/2019-03-01/te_13_19b_2_gdp
    [7863, 59, "2026-10-19 19:31:53"], // core_econ/2018-09-21/te_9_19
    [7864, 59, "2026-10-19 19:30:12"], // core_econ/2019-02-02/figure_18_23_updated
    [7865, 59, "2026-10-19 19:31:46"], // core_econ/2019-02-03/te_20_19a
    [7866, 59, "2026-10-19 19:26:34"], // core_econ/2020-07-24/te_17_4
    [7867, 59, "2026-10-19 19:27:28"], // core_econ/2019-03-06/figure_22_16_updated_hours
    [7868, 59, "2026-10-19 19:32:20"], // core_econ/2018-09-27/te_13_1
    [7869, 59, "2026-10-19 19:25:54"], // core_econ/2020-07-24/figure_19_7
    [7870, 59, "2026-10-19 19:33:43"], // core_econ/2018-09-27/te_13_9a
    [7871, 59, "2026-10-19 19:29:24"], // core_econ/2020-06-25/figure_15_3
    [7872, 59, "2026-10-19 19:32:59"], // core_econ/2019-01-07/figure_19_11_2
    [7873, 59, "2026-10-19 19:35:20"], // core_econ/2020-07-02/figure_17_1c_1
    [7874, 59, "2026-10-19 19:32:10"], // core_econ/2020-07-24/te_13_3_gdp
    [7875, 59, "2026-10-19 19:41:55"], // core_econ/2020-07-29/te_17_13_union
    [7876, 59, "2026-10-19 19:28:27"], // core_econ/2019-05-06/figure_19_1__version2
    [7877, 59, "2026-10-19 19:36:51"], // core_econ/2019-03-06/te_20_25a_gdp
    [7878, 59, "2026-10-19 19:41:43"], // core_econ/2020-07-29/owid_17_8_unemp_gov
    [7879, 59, "2026-10-19 19:41:51"], // core_econ/2020-07-16/te_19_30b_1
    [7880, 59, "2026-10-19 19:32:57"], // core_econ/2018-09-17/figure_3_21
    [7881, 59, "2026-10-19 19:28:02"], // core_econ/2018-09-20/figure_4_9b
    [7882, 59, "2026-10-19 19:32:41"], // core_econ/2019-01-08/figure_19_14
    [7883, 59, "2026-10-19 19:33:32"], // core_econ/2018-11-18/figure_16_14_2
    [7884, 59, "2026-10-19 19:41:47"], // core_econ/2019-01-26/te_17_11
    [7885, 59, "2026-10-19 19:32:01"], // core_econ/2019-03-07/te_3_2_time
    [7886, 59, "2026-10-19 19:25:50"], // core_econ/2019-01-26/te_16_12_wage
    [7887, 59, "2026-10-19 19:31:33"], // core_econ/2020-07-02/figure_17_1c_2
    [7888, 59, "2026-10-19 19:42:31"], // core_econ/2019-03-07/te_3_2_gdp
    [7889, 59, "2026-10-19 19:32:19"], // core_econ/2020-07-02/figure_17_1b_2
    [7890, 59, "2026-10-19 19:35:43"], // core_econ/2020-08-03/figure_19_4_updated
    [7891, 59, "2026-10-19 19:42:47"], // core_econ/2019-01-26/te_16_18
    [7892, 59, "2026-10-19 19:28:21"], // core_econ/2020-07-29/owid_17_8_rir
    [7893, 59, "2026-10-19 19:32:30"], // core_econ/2020-08-03/figure_19_3_updated
    [7894, 59, "2026-10-19 19:35:23"], // core_econ/2020-07-17/te_19_30b_2
    [7895, 59, "2026-10-19 19:32:04"], // core_econ/2019-01-26/te_16_14
    [7896, 59, "2026-10-19 19:30:50"], // core_econ/2019-07-10/te_19_30a_1
    [7897, 59, "2026-10-19 19:25:57"], // core_econ/2020-08-03/te_22_2
    [7898, 59, "2026-10-19 19:29:55"], // core_econ/2019-03-01/figure_15_20_inflation
    [7899, 59, "2026-10-19 19:28:53"], // core_econ/2019-03-01/te_13_19a_consumption
    [7900, 59, "2026-10-19 19:32:17"], // core_econ/2020-07-29/figure_17_28_budget_balance
    [7901, 59, "2026-10-19 19:33:12"], // core_econ/2018-11-17/te_16_12
    [7902, 59, "2026-10-19 19:38:14"], // core_econ/2020-07-29/te_17_16_unemployment
    [7903, 59, "2026-10-19 19:33:33"], // core_econ/2020-07-29/te_18_8
    [7904, 59, "2026-10-19 19:32:46"], // core_econ/2018-08-29/figure1_10
    [7905, 59, "2026-10-19 19:33:50"], // core_econ/2018-09-08/figure1_3b
    [7906, 59, "2026-10-19 19:26:45"], // core_econ/2019-01-25/te_13_9b
    [7907, 59, "2026-10-19 19:37:22"], // core_econ/2019-01-05/figure_18_1
    [7908, 59, "2026-10-19 19:29:57"], // core_econ/2019-11-22/te_1_1
    [7909, 59, "2026-10-19 19:33:03"], // core_econ/2020-08-04/te_20_1
    [7910, 59, "2026-10-19 19:33:35"], // core_econ/2019-03-06/te_21_3_year
    [7911, 59, "2026-10-19 19:28:43"], // core_econ/2018-09-15/figure_2_20
    [7912, 59, "2026-10-19 19:30:15"], // core_econ/2019-02-03/figure_20_22
    [7913, 59, "2026-10-19 19:31:33"], // core_econ/2019-01-02/te_1_11
    [7914, 59, "2026-10-19 19:30:49"], // core_econ/2019-03-06/figure_22_17_gini
    [7915, 59, "2026-10-19 19:29:54"], // core_econ/2019-01-06/te_19_5
    [7916, 59, "2026-10-19 19:30:41"], // core_econ/2020-07-08/tesa_1_4
    [7917, 59, "2026-10-19 19:28:09"], // core_econ/2018-09-27/_13_1b
    [7918, 59, "2026-10-19 19:27:06"], // core_econ/2020-07-28/te_14_1_gdp
    [7919, 59, "2026-10-19 19:27:32"], // core_econ/2019-03-01/te_13_19b_capital
    [7920, 59, "2026-10-19 19:29:21"], // core_econ/2019-03-06/te_20_25b_env
    [7921, 59, "2026-10-19 19:30:45"], // core_econ/2020-07-08/tesa_14_15
    [7922, 59, "2026-10-19 19:32:30"], // core_econ/2019-03-01/te_15_1_rulingparty
    [7923, 59, "2026-10-19 19:33:12"], // core_econ/2019-03-01/te_13_19a_gdp
    [7924, 59, "2026-10-19 19:26:01"], // core_econ/2019-01-07/figure_19_11
    [7925, 59, "2026-10-19 19:33:24"], // core_econ/2020-07-28/te_16_1
    [7926, 59, "2026-10-19 19:30:07"], // core_econ/2020-07-24/te_15_6
    [7927, 59, "2026-10-19 19:35:30"], // core_econ/2019-03-01/te_15_1_inflation
    [7928, 59, "2026-10-19 19:30:03"], // core_econ/2019-03-01/te_13_19b_consumption
    [7929, 59, "2026-10-19 19:31:35"], // core_econ/2019-01-25/te_13_21
    [7930, 59, "2026-10-19 19:38:22"], // core_econ/2020-07-02/figure_17_1a_2
    [7931, 59, "2026-10-19 19:25:52"], // core_econ/2020-07-29/figure_17_8_nominal_ir
    [7932, 59, "2026-10-19 19:33:14"], // core_econ/2019-03-01/te_13_19a_capital
    [7933, 59, "2026-10-19 19:26:43"], // core_econ/2018-09-15/figure_2_11
    [7934, 59, "2026-10-19 19:33:36"], // core_econ/2018-09-20/te_5_16
    [7935, 59, "2026-10-19 19:30:26"], // core_econ/2019-01-25/te_15_13
    [7936, 59, "2026-10-19 19:27:35"], // core_econ/2019-02-03/te_20_19b
    [7937, 59, "2026-10-19 19:27:37"], // core_econ/2020-06-25/figure_7_21
    [7938, 59, "2026-10-19 19:27:59"], // core_econ/2019-01-05/te_18_12
    [7939, 59, "2026-10-19 19:37:32"], // core_econ/2019-03-01/te_13_19a_2_gdp
    [7940, 59, "2026-10-19 19:26:55"], // core_econ/2020-10-06/figure_15_6_united_states_decades
    [7941, 59, "2026-10-19 19:27:21"], // core_econ/2019-03-01/te_13_19b_gdp
    [7942, 59, "2026-10-19 19:37:59"], // core_econ/2020-07-28/figure_16_3
    [7943, 59, "2026-10-19 19:29:07"], // core_econ/2020-07-02/figure_17_1a
    [7944, 59, "2026-10-19 19:33:29"], // core_econ/2020-08-03/figure_17_17_updated
    [7945, 59, "2026-10-19 19:30:48"], // core_econ/2020-07-02/figure_17_1b
    [7946, 59, "2026-10-19 19:33:38"], // core_econ/2019-01-21/te_3_1
    [7947, 59, "2026-10-19 19:35:56"], // core_econ/2019-01-07/figure_19_9
    [7948, 59, "2026-10-19 19:27:36"], // core_econ/2018-08-29/figure1_7
    [7949, 59, "2026-10-19 19:28:33"], // core_econ/2020-07-28/te_13_20c
    [7950, 59, "2026-10-19 19:32:07"], // core_econ/2020-07-17/te_13_4
    [7951, 59, "2026-10-19 20:05:58"], // itopf/2026-05-06/oil_spills
    [7952, 79, "2026-11-23 23:11:37"], // washu/2026-04-22/pm25_air_pollution
    [7953, 79, "2026-11-23 23:13:58"], // aqli/2026-03-30/air_quality_life_index
    [7954, 59, "2026-10-19 19:10:11"], // fasttrack/latest/deforestation_commodity_singh_perrson
    [7955, 59, "2026-10-19 19:09:59"], // fasttrack/latest/deforestation_by_commodity_singh
    [7956, 59, "2026-06-03 08:54:00"], // climate/2026-05-13/sea_ice_extent_by_year
    [7957, 59, "2026-06-03 08:54:01"], // climate/2026-05-13/sea_ice_anomalies_by_month
    [7958, 59, "2026-06-03 08:54:03"], // climate/2026-05-13/sea_ice_extent_by_decade
    [7959, 59, "2026-06-03 10:04:54"], // climate/2026-05-13/climate_change_impacts_annual
    [7960, 59, "2026-06-03 10:04:57"], // climate/2026-05-13/climate_change_impacts_monthly
    [7961, 58, "2026-12-07 10:10:08"], // war/2026-05-13/status_of_world_nuclear_forces
    [7962, 58, "2026-12-07 10:10:20"], // war/2026-05-13/nuclear_weapons_treaties_country_counts
    [7963, 58, "2026-12-07 10:10:21"], // war/2026-05-13/nuclear_weapons_treaties
    [7964, 58, "2026-12-07 10:10:10"], // war/2026-05-13/nuclear_weapons_inventories
    [7965, 58, "2026-12-07 10:10:10"], // war/2026-05-13/nuclear_weapons_tests
    [7966, 52, "2026-11-26 17:30:04"], // food/2026-05-06/clark_et_al_2022
    [7967, 58, "2026-05-19 07:50:57"], // rff/2026-05-18/emissions_weighted_carbon_price
    [7968, 58, "2026-05-19 07:52:36"], // rff/2026-05-18/world_carbon_pricing
    [7969, 59, "2026-10-19 19:10:17"], // fasttrack/latest/deforestation_trade_singh
    [7970, 52, "2026-10-25 20:25:08"], // lgbt_rights/2026-05-11/lgbti_national_policy_dataset
    [7971, 79, "2026-11-23 23:16:00"], // lgbt_rights/2026-05-14/equaldex
    [7972, 47, "2026-11-26 05:17:27"], // health/2026-06-01/deaths_karlinsky
    [7973, 47, "2026-11-26 05:17:27"], // who/2026-03-17/guinea_worm
    [7974, 79, "2026-11-23 23:12:57"], // pew/2026-06-03/same_sex_marriage
    [7975, 79, "2026-11-23 23:29:49"], // who/2026-05-22/gho
    [7976, 59, "2026-10-19 20:05:29"], // iwc/2026-05-29/whaling_total_catches
    [7977, 47, "2026-11-26 05:17:27"], // biodiversity/2026-05-29/long_run_whaling
    [7978, 59, "2026-10-19 20:06:13"], // hyde/2026-06-08/all_indicators
    [7979, 52, "2026-08-13 17:59:36"], // artificial_intelligence/2026-06-08/nvidia_revenue
    [7980, 59, "2026-10-19 20:03:59"], // rff/2026-06-10/emissions_weighted_carbon_price
    [7981, 59, "2026-10-19 20:05:46"], // rff/2026-06-10/world_carbon_pricing
    [7982, 59, "2026-10-19 19:47:52"], // energy/2025-11-10/ireland_metered_consumption
    [7983, 52, "2026-10-25 20:30:22"], // energy/2026-04-27/energy_ai
    [7984, 59, "2026-10-19 20:27:01"], // animal_welfare/2026-06-11/eggs_and_hens_statistics
    [7985, 79, "2026-11-23 23:16:27"], // war/2026-06-10/ucdp
    [7986, 79, "2026-11-23 23:18:05"], // war/2026-06-10/ucdp_prio
    [7987, 58, "2026-11-26 10:04:18"], // imf/2026-06-12/public_finances_modern_history
    [7988, 46, "2026-09-09 23:20:59"], // lis/2026-06-12/luxembourg_income_study
    [7989, 59, "2026-10-19 19:45:34"], // artificial_intelligence/2026-06-12/ai_diffusion_msft
    [7990, 79, "2026-11-23 23:12:38"], // lgbt_rights/2026-06-15/criminalization_mignot
    [7991, 47, "2026-11-26 05:17:26"], // iwc/2026-06-07/iwc_members
    [7992, 46, "2026-11-26 13:33:27"], // unodc/2026-06-12/homicide
    [7993, 59, "2026-10-19 20:03:14"], // iea/2026-06-18/ev_charging_points
    [7994, 47, "2026-11-26 05:18:34"], // faostat/2026-05-22/additional_variables
    [7995, 62, "2026-07-07 11:02:38"], // climate/2026-06-19/yearly_burned_area
    [7996, 62, "2026-06-19 18:42:03"], // climate/2026-06-19/nasa_ozone_hole
    [7997, 62, "2026-06-19 18:42:06"], // climate/2026-06-19/sea_ice_extent_by_year
    [7998, 62, "2026-06-19 18:42:07"], // climate/2026-06-19/sea_ice_extent_by_decade
    [7999, 62, "2026-06-19 18:42:08"], // climate/2026-06-19/sea_ice_anomalies_by_month
    [8002, 62, "2026-06-19 18:50:54"], // climate/2026-06-19/climate_change_impacts_monthly
    [8003, 62, "2026-06-19 18:50:56"], // climate/2026-06-19/climate_change_impacts_annual
    [8005, 62, "2026-07-07 12:31:11"], // climate/2026-06-19/wildfires_by_week
    [8006, 62, "2026-07-07 12:31:06"], // climate/2026-06-19/wildfires_by_year
    [8007, 62, "2026-07-07 12:31:15"], // climate/2026-06-19/weekly_wildfires
    [8014, 62, "2026-07-07 12:31:39"], // climate/2026-06-19/wildfires_by_week_average
    [8015, 47, "2026-11-26 05:18:13"], // unesco/2026-05-12/education_sdgs
    [8016, 47, "2026-11-26 05:19:15"], // unesco/2026-05-12/education_opri
    [8017, 79, "2026-11-23 23:12:45"], // un/2026-06-09/igme
    [8018, 79, "2026-11-23 23:16:41"], // un/2026-06-09/long_run_child_mortality
    [8019, 47, "2026-11-26 05:18:14"], // literacy/2026-05-12/historic_literacy_omm
    [8020, 52, "2026-08-17 18:10:13"], // wb/2026-06-26/world_bank_pip
    [8021, 79, "2026-11-23 23:17:45"], // emissions/2026-06-15/emissions_by_human_activity
    [8022, 79, "2026-11-23 23:18:16"], // emissions/2026-06-15/emissions_by_human_activity_including_gross_lulucf
    [8023, 79, "2026-11-23 23:18:18"], // emissions/2026-06-15/emissions_by_human_activity_splitting_electricity
    [8024, 79, "2026-11-23 23:18:19"], // emissions/2026-06-15/emissions_by_human_activity_including_gross_lulucf_splitting_electricity
    [8025, 59, "2026-10-19 19:10:07"], // fasttrack/latest/uk_wealth_share_top1
    [8026, 59, "2026-10-19 19:10:05"], // fasttrack/latest/us_wealth_share_top1
    [8027, 59, "2026-10-19 19:10:28"], // fasttrack/latest/france_wealth_share_top1
    [8028, 58, "2026-12-07 10:10:06"], // animal_welfare/2026-07-01/fur_laws
    [8029, 59, "2026-10-19 19:45:10"], // neglected_tropical_diseases/2026-06-25/funding
    [8030, 59, "2026-10-19 19:46:00"], // neglected_tropical_diseases/2026-06-25/schistosomiasis
    [8031, 59, "2026-10-19 20:02:18"], // neglected_tropical_diseases/2026-06-25/lymphatic_filariasis
    [8032, 59, "2026-10-19 20:02:26"], // neglected_tropical_diseases/2026-06-25/soil_transmitted_helminthiases
    [8033, 59, "2026-10-19 20:08:10"], // wid/2026-06-18/world_inequality_database
    [8034, 58, "2026-08-26 18:12:07"], // oecd/2026-07-07/health_expenditure
    [8035, 59, "2026-10-19 19:45:33"], // agriculture/2024-06-07/employment_in_fisheries_and_aquaculture
    [8036, 79, "2026-11-23 23:11:23"], // wb/2026-07-01/income_groups
    [8037, 79, "2026-11-23 23:14:54"], // agriculture/2026-07-03/population_fed_by_synthetic_nitrogen
    [8038, 59, "2026-10-19 20:05:48"], // agriculture/2026-07-03/cropland_projections
    [8039, 79, "2026-11-23 23:17:54"], // agriculture/2026-07-03/meat_projections
    [8040, 52, "2026-08-12 10:24:14"], // climate/2026-07-10/yearly_burned_area
    [8041, 52, "2026-07-30 01:59:36"], // climate/2026-07-10/sea_ice_extent_by_year
    [8042, 52, "2026-07-30 01:59:39"], // climate/2026-07-10/sea_ice_extent_by_decade
    [8043, 52, "2026-07-30 01:59:35"], // climate/2026-07-10/sea_ice_anomalies_by_month
    [8044, 52, "2026-08-17 17:56:18"], // climate/2026-07-10/sst
    [8045, 52, "2026-08-17 17:56:16"], // climate/2026-07-10/sst_by_month
    [8046, 52, "2026-08-17 18:32:31"], // climate/2026-07-10/nasa_ozone_hole
    [8047, 52, "2026-08-17 19:05:29"], // climate/2026-07-10/climate_change_impacts_monthly
    [8048, 52, "2026-08-17 19:05:34"], // climate/2026-07-10/climate_change_impacts_annual
    [8050, 70, "2026-07-21 12:04:51"], // climate/2026-07-10/weekly_wildfires
    [8053, 52, "2026-08-17 17:58:48"], // climate/2026-07-10/total_precipitation_annual
    [8054, 52, "2026-08-17 18:01:12"], // climate/2026-07-10/surface_temperature_annual_average
    [8055, 52, "2026-08-17 18:01:22"], // climate/2026-07-10/surface_temperature_anomalies
    [8056, 52, "2026-08-17 18:01:27"], // climate/2026-07-10/surface_global_monthly_anomaly_all_countries
    [8057, 52, "2026-08-17 18:01:17"], // climate/2026-07-10/surface_temperature
    [8058, 52, "2026-08-17 18:01:26"], // climate/2026-07-10/surface_country_level_monthly_anomaly
    [8059, 52, "2026-08-17 18:01:25"], // climate/2026-07-10/surface_temperature_monthly
    [8060, 79, "2026-11-23 23:16:36"], // agriculture/2026-07-08/livestock_counts
    [8061, 59, "2026-10-19 19:47:37"], // antibiotics/2026-06-30/testing_coverage
    [8062, 59, "2026-10-19 20:04:22"], // antibiotics/2026-06-30/who_glass_by_antibiotic
    [8063, 59, "2026-10-19 19:46:02"], // antibiotics/2026-06-30/antimicrobial_usage
    [8064, 79, "2026-11-23 23:05:38"], // un/2026-07-10/energy_balances
    [8065, 47, "2026-11-26 05:17:28"], // growth/2026-07-02/structural_transformation_omm
    [8066, 59, "2026-10-19 20:07:15"], // wb/2026-07-14/worldwide_bureaucracy_indicators
    [8067, 59, "2026-10-19 19:46:26"], // gallup/2026-07-15/ai_indicator
    [8068, 52, "2026-08-17 17:58:32"], // artificial_intelligence/2026-07-15/robotaxis
    [8069, 59, "2026-10-19 19:36:30"], // wash/2026-07-02/bathing_water
    [8070, 59, "2026-10-19 19:29:56"], // clio_infra/2026-07-16/clio_infra__human_capital
    [8071, 52, "2026-07-30 03:13:09"], // worldbank_wdi/2026-07-14/wdi
    [8072, 59, "2026-10-19 20:05:26"], // iea/2026-07-20/share_of_households_with_air_conditioning
    [8073, 52, "2026-08-13 17:59:41"], // us_census_bureau/2026-07-20/datacenter_construction
    [8074, 59, "2026-10-19 20:05:52"], // emissions/2026-07-13/net_zero_tracker
    [8075, 59, "2026-10-19 20:50:06"], // cow/2026-07-22/national_material_capabilities
    [8076, 79, "2026-11-23 23:16:11"], // harvard/2026-07-22/global_military_spending_dataset
    [8077, 52, "2026-07-30 03:15:25"], // climate/2026-07-27/weekly_wildfires
    [8078, 52, "2026-07-30 03:15:24"], // climate/2026-07-27/wildfires_by_year
    [8079, 52, "2026-07-30 03:15:30"], // climate/2026-07-27/wildfires_by_week
    [8080, 52, "2026-07-30 03:16:25"], // climate/2026-07-27/wildfires_by_week_average
    [8081, 59, "2026-10-19 19:44:26"], // economics/2026-07-28/wealth_uk
    [8082, 59, "2026-10-19 19:45:55"], // economics/2026-07-28/saez_zucman_wealth_shares
    [8083, 79, "2026-11-23 23:12:03"], // oecd/2026-07-27/official_development_assistance
    [8084, 59, "2026-10-19 20:05:43"], // economics/2026-07-28/wealth_france
    [8085, 79, "2026-11-23 23:17:12"], // worldbank_wdi/2026-07-27/wdi
    [8086, 79, "2026-11-23 23:18:12"], // growth/2026-07-29/gdp_historical
    [8087, 70, "2026-08-04 12:00:58"], // climate/2026-08-01/weekly_wildfires
    [8088, 58, "2026-08-01 11:51:09"], // climate/2026-08-01/wildfires_by_year
    [8089, 58, "2026-08-01 11:51:26"], // climate/2026-08-01/wildfires_by_week
    [8090, 58, "2026-08-01 11:51:20"], // climate/2026-08-01/wildfires_by_week_average
    [8091, 59, "2026-10-19 19:44:25"], // child_labor/2026-08-03/child_work_incidence_italy
    [8092, 59, "2026-10-19 20:05:15"], // child_labor/2026-08-03/child_work_incidence_us
    [8093, 79, "2026-11-23 23:05:41"], // energy_institute/2026-06-30/statistical_review_of_world_energy
    [8094, 58, "2026-11-26 14:01:41"], // energy/2026-06-30/fossil_fuels
    [8095, 58, "2026-11-26 14:01:43"], // energy/2026-06-30/energy_mix
    [8096, 58, "2026-11-26 14:01:57"], // energy/2026-06-30/electricity_mix
    [8097, 58, "2026-11-26 14:01:48"], // energy/2026-06-30/global_historical_electricity_scaling
    [8098, 58, "2026-11-26 14:01:48"], // energy/2026-06-30/energy_ai
    [8099, 52, "2026-10-25 20:30:20"], // energy/2026-06-30/carbon_intensity_of_energy
    [8100, 52, "2026-08-12 12:26:52"], // climate/2026-08-07/weekly_wildfires
    [8101, 52, "2026-08-12 12:26:53"], // climate/2026-08-07/wildfires_by_year
    [8102, 52, "2026-08-12 12:26:48"], // climate/2026-08-07/wildfires_by_week
    [8103, 52, "2026-08-12 12:28:59"], // climate/2026-08-07/wildfires_by_week_average
    [8104, 52, "2026-08-17 19:48:26"], // climate/2026-08-14/weekly_wildfires
    [8105, 52, "2026-08-17 19:48:28"], // climate/2026-08-14/wildfires_by_year
    [8106, 52, "2026-08-17 19:48:34"], // climate/2026-08-14/wildfires_by_week
    [8107, 52, "2026-08-17 19:49:34"], // climate/2026-08-14/wildfires_by_week_average
    [8108, 79, "2026-11-23 23:05:40"], // fao/2026-08-07/water_withdrawals
    [8109, 46, "2026-08-18 15:51:41"], // us_census_bureau/2026-08-18/datacenter_construction
    [8110, 79, "2026-11-23 23:18:01"], // who/2026-08-18/cholera_cases_and_deaths
    [8111, 58, "2026-08-21 10:40:34"], // climate/2026-08-21/nasa_ozone_hole
    [8112, 58, "2026-08-21 10:40:36"], // climate/2026-08-21/yearly_burned_area
    [8113, 46, "2026-09-09 23:20:00"], // climate/2026-08-21/sst_by_month
    [8114, 46, "2026-09-09 23:19:58"], // climate/2026-08-21/sst
    [8115, 46, "2026-09-09 23:12:38"], // climate/2026-08-21/sea_ice_extent_by_year
    [8116, 46, "2026-09-09 23:12:38"], // climate/2026-08-21/sea_ice_extent_by_decade
    [8117, 46, "2026-09-09 23:12:39"], // climate/2026-08-21/sea_ice_anomalies_by_month
    [8118, 46, "2026-09-09 23:32:06"], // climate/2026-08-21/climate_change_impacts_annual
    [8119, 46, "2026-09-09 23:32:09"], // climate/2026-08-21/climate_change_impacts_monthly
    [8120, 58, "2026-08-26 19:05:36"], // climate/2026-08-21/wildfires_by_year
    [8121, 58, "2026-08-26 19:05:43"], // climate/2026-08-21/wildfires_by_week
    [8122, 58, "2026-08-26 19:05:38"], // climate/2026-08-21/weekly_wildfires
    [8123, 58, "2026-08-26 19:06:10"], // climate/2026-08-21/wildfires_by_week_average
    [8124, 46, "2026-09-09 23:17:06"], // climate/2026-08-21/total_precipitation_annual
    [8125, 46, "2026-09-09 23:24:59"], // climate/2026-08-21/surface_global_monthly_anomaly_all_countries
    [8126, 46, "2026-09-09 23:24:59"], // climate/2026-08-21/surface_country_level_monthly_anomaly
    [8127, 46, "2026-09-09 23:25:16"], // climate/2026-08-21/surface_temperature_monthly
    [8128, 46, "2026-09-09 23:25:07"], // climate/2026-08-21/surface_temperature_annual_average
    [8129, 46, "2026-09-09 23:25:10"], // climate/2026-08-21/surface_temperature
    [8130, 46, "2026-09-09 23:25:05"], // climate/2026-08-21/surface_temperature_anomalies
    [8131, 59, "2026-10-19 19:46:34"], // artificial_intelligence/2026-08-20/robotaxis
    [8132, 58, "2026-12-07 09:55:16"], // un/2026-07-31/un_sdg
    [8133, 59, "2026-10-19 20:01:32"], // oecd/2026-08-27/health_expenditure
    [8134, 59, "2026-10-19 20:26:59"], // health_expenditure/2026-08-27/health_expenditure_omm
    [8135, 46, "2026-09-10 01:11:38"], // climate/2026-08-28/weekly_wildfires
    [8136, 46, "2026-09-10 01:11:38"], // climate/2026-08-28/wildfires_by_year
    [8137, 46, "2026-09-10 01:11:44"], // climate/2026-08-28/wildfires_by_week
    [8138, 46, "2026-09-10 01:13:10"], // climate/2026-08-28/wildfires_by_week_average
    [8139, 58, "2026-12-07 10:10:13"], // irena/2026-07-28/renewable_power_generation_costs
    [8140, 58, "2026-12-07 10:10:12"], // irena/2026-07-28/renewable_energy_patents
    [8141, 58, "2026-12-07 10:10:12"], // irena/2026-07-28/renewable_capacity_by_technology
    [8142, 58, "2026-12-07 10:10:13"], // irena/2026-07-28/renewable_capacity
    [8143, 59, "2026-10-19 20:48:51"], // energy/2026-07-28/photovoltaic_cost_and_capacity
    [8144, 58, "2026-12-01 15:40:39"], // migration/2026-07-22/us_foreign_born_population
    [8145, 79, "2026-11-23 23:12:08"], // migration/2026-07-22/us_lawful_permanent_residents
    [8146, 58, "2026-12-07 10:10:11"], // animal_welfare/2026-09-01/chick_culling_laws
    [8147, 59, "2026-10-19 19:47:43"], // artificial_intelligence/2026-09-02/nvidia_revenue
    [8148, 59, "2026-10-19 20:01:40"], // health/2026-09-02/eurostat_cancer
    [8149, 59, "2026-10-19 20:02:22"], // oecd/2026-08-14/time_use
    [8150, 62, "2026-12-08 10:04:29"], // artificial_intelligence/2026-09-07/frontiermath
    [8151, 59, "2026-10-19 19:46:28"], // cancer/2026-09-02/gco_cancer_survival
    [8152, 59, "2026-10-12 17:36:42"], // climate/2026-09-11/sea_ice_extent_by_year
    [8153, 59, "2026-10-12 17:36:44"], // climate/2026-09-11/sea_ice_anomalies_by_month
    [8154, 59, "2026-10-12 17:36:46"], // climate/2026-09-11/sea_ice_extent_by_decade
    [8155, 52, "2026-10-13 01:46:59"], // climate/2026-09-11/yearly_burned_area
    [8156, 59, "2026-10-12 18:03:22"], // climate/2026-09-11/sst_by_month
    [8157, 59, "2026-10-12 18:03:20"], // climate/2026-09-11/sst
    [8158, 59, "2026-10-12 18:00:57"], // climate/2026-09-11/nasa_ozone_hole
    [8159, 59, "2026-10-12 18:38:34"], // climate/2026-09-11/climate_change_impacts_annual
    [8160, 59, "2026-10-12 18:38:36"], // climate/2026-09-11/climate_change_impacts_monthly
    [8161, 58, "2026-09-17 10:08:40"], // climate/2026-09-11/weekly_wildfires
    [8162, 58, "2026-09-17 10:08:37"], // climate/2026-09-11/wildfires_by_year
    [8163, 58, "2026-09-17 10:08:28"], // climate/2026-09-11/wildfires_by_week
    [8164, 58, "2026-09-17 10:08:41"], // climate/2026-09-11/wildfires_by_week_average
    [8165, 59, "2026-10-12 18:04:43"], // climate/2026-09-11/total_precipitation_annual
    [8166, 59, "2026-10-12 17:35:29"], // climate/2026-09-11/surface_global_monthly_anomaly_all_countries
    [8167, 59, "2026-10-12 17:35:31"], // climate/2026-09-11/surface_country_level_monthly_anomaly
    [8168, 59, "2026-10-12 17:35:34"], // climate/2026-09-11/surface_temperature_monthly
    [8169, 59, "2026-10-12 17:35:35"], // climate/2026-09-11/surface_temperature
    [8170, 59, "2026-10-12 17:35:28"], // climate/2026-09-11/surface_temperature_annual_average
    [8171, 59, "2026-10-12 17:35:40"], // climate/2026-09-11/surface_temperature_anomalies
    [8172, 59, "2026-10-19 20:03:11"], // lis/2026-09-18/luxembourg_income_study
    [8173, 58, "2026-09-18 10:23:48"], // climate/2026-09-18/weekly_wildfires
    [8174, 58, "2026-09-18 10:23:39"], // climate/2026-09-18/wildfires_by_year
    [8175, 58, "2026-09-18 10:23:57"], // climate/2026-09-18/wildfires_by_week
    [8176, 58, "2026-09-18 10:23:50"], // climate/2026-09-18/wildfires_by_week_average
    [8177, 58, "2026-09-26 08:17:47"], // climate/2026-09-25/weekly_wildfires
    [8178, 58, "2026-09-26 08:17:39"], // climate/2026-09-25/wildfires_by_year
    [8179, 58, "2026-09-26 08:17:56"], // climate/2026-09-25/wildfires_by_week
    [8180, 58, "2026-09-26 08:17:51"], // climate/2026-09-25/wildfires_by_week_average
    [8181, 52, "2026-10-13 02:42:03"], // climate/2026-09-28/wildfires_by_year
    [8182, 52, "2026-10-13 02:42:06"], // climate/2026-09-28/weekly_wildfires
    [8183, 52, "2026-10-13 02:42:02"], // climate/2026-09-28/wildfires_by_week
    [8184, 52, "2026-10-13 02:43:02"], // climate/2026-09-28/wildfires_by_week_average
    [8185, 59, "2026-10-19 20:06:15"], // wb/2026-09-22/poverty_projections
    [8186, 58, "2026-11-18 14:56:35"], // wb/2026-09-22/world_bank_pip
    [8187, 59, "2026-10-19 20:01:36"], // us_census_bureau/2026-10-02/datacenter_construction
    [8188, 59, "2026-10-19 20:04:18"], // health/2026-10-05/maternal_tetanus
    [8189, 59, "2026-10-19 19:28:03"], // biodiversity/2026-09-30/living_planet_index_completeness
    [8190, 59, "2026-10-19 19:47:55"], // biodiversity/2026-09-30/living_planet_index
    [8191, 59, "2026-10-19 19:28:26"], // biodiversity/2026-09-30/living_planet_index_share
    [8192, 59, "2026-10-19 20:26:56"], // oecd/2026-10-09/family_database
    [8193, 59, "2026-10-19 20:03:12"], // who/2026-10-07/polio_vaccine_schedule
    [8194, 59, "2026-10-19 19:45:47"], // who/2026-10-07/vaccination_introductions
    [8195, 59, "2026-10-19 19:47:08"], // eurostat/2026-07-29/eu_wild_bird_populations
    [8196, 59, "2026-10-19 19:47:44"], // who/2026-10-02/icd_codes
    [8197, 52, "2026-10-13 01:49:30"], // missing_data/2026-10-02/who_md_suicides
    [8198, 59, "2026-10-19 20:27:48"], // climate/2026-10-12/yearly_burned_area
    [8199, 59, "2026-10-19 19:46:08"], // climate/2026-10-12/sea_ice_anomalies_by_month
    [8200, 59, "2026-10-19 19:46:06"], // climate/2026-10-12/sea_ice_extent_by_decade
    [8201, 59, "2026-10-19 19:46:07"], // climate/2026-10-12/sea_ice_extent_by_year
    [8202, 59, "2026-10-19 19:45:23"], // climate/2026-10-12/nasa_ozone_hole
    [8203, 59, "2026-10-19 20:06:14"], // climate/2026-10-12/sst
    [8204, 59, "2026-10-19 20:06:13"], // climate/2026-10-12/sst_by_month
    [8205, 59, "2026-10-19 20:42:07"], // climate/2026-10-12/climate_change_impacts_annual
    [8206, 59, "2026-10-19 20:42:03"], // climate/2026-10-12/climate_change_impacts_monthly
    [8207, 52, "2026-10-25 20:28:45"], // climate/2026-10-12/weekly_wildfires
    [8208, 52, "2026-10-25 20:28:52"], // climate/2026-10-12/wildfires_by_week
    [8209, 52, "2026-10-25 20:28:41"], // climate/2026-10-12/wildfires_by_year
    [8210, 52, "2026-10-25 20:30:14"], // climate/2026-10-12/wildfires_by_week_average
    [8211, 59, "2026-10-19 20:04:15"], // climate/2026-10-12/total_precipitation_annual
    [8212, 59, "2026-10-19 20:05:05"], // climate/2026-10-12/surface_temperature_annual_average
    [8213, 59, "2026-10-19 20:04:57"], // climate/2026-10-12/surface_temperature
    [8214, 59, "2026-10-19 20:05:00"], // climate/2026-10-12/surface_country_level_monthly_anomaly
    [8215, 59, "2026-10-19 20:04:55"], // climate/2026-10-12/surface_global_monthly_anomaly_all_countries
    [8216, 59, "2026-10-19 20:05:03"], // climate/2026-10-12/surface_temperature_monthly
    [8217, 59, "2026-10-19 20:05:08"], // climate/2026-10-12/surface_temperature_anomalies
    [8218, 59, "2026-10-19 20:02:34"], // who/2026-10-05/hpv_vaccination_coverage
    [8219, 79, "2026-11-23 23:17:47"], // who/2026-10-05/vaccination_coverage
    [8220, 59, "2026-10-19 20:08:12"], // cardiovascular_diseases/2026-10-13/deaths_from_cardiovascular_diseases_vs_other
    [8221, 58, "2026-11-27 09:56:03"], // maternal_mortality/2026-10-13/maternal_mortality
    [8222, 52, "2026-11-02 14:06:16"], // who/2026-10-13/mortality_database
    [8223, 79, "2026-11-23 23:13:08"], // oecd/2026-10-07/climate_related_official_development_assistance
    [8224, 79, "2026-11-23 23:15:03"], // health/2026-10-13/diphtheria_deaths
    [8225, 79, "2026-11-23 23:13:59"], // health/2026-10-13/pertussis_deaths
    [8226, 79, "2026-11-23 23:13:24"], // health/2026-10-13/measles_deaths_long_run
    [8227, 79, "2026-11-23 23:09:05"], // missing_data/2026-10-14/who_md_suicides
    [8228, 79, "2026-11-23 23:05:46"], // un/2026-10-15/married_women
    [8229, 52, "2026-11-02 13:59:29"], // homicide/2026-10-15/homicide_long_run_omm
    [8230, 59, "2026-10-19 19:46:21"], // artificial_intelligence/2026-10-19/stackoverflow_ai_usage
    [8231, 62, "2026-10-21 08:35:24"], // gallup/2026-10-20/ai_indicator
    [8232, 62, "2026-10-22 16:22:32"], // imf/2026-10-20/world_economic_outlook
    [8233, 58, "2026-12-07 10:10:21"], // emdat/2026-10-21/natural_disasters_global_by_deaths
    [8234, 79, "2026-11-23 23:17:29"], // emdat/2026-10-21/natural_disasters_impact
    [8235, 58, "2026-12-07 10:10:21"], // emdat/2026-10-21/natural_disasters_global_by_type
    [8236, 79, "2026-11-23 23:17:57"], // emdat/2026-10-21/natural_disasters
    [8237, 52, "2026-10-22 22:02:02"], // hmd/2026-10-22/hfd
    [8238, 46, "2026-10-23 07:08:57"], // ons/2026-10-23/marriages
    [8239, 62, "2026-10-23 09:56:03"], // trade/2026-10-22/wto_trade_growth
    [8240, 79, "2026-11-23 23:17:53"], // imf/2026-10-05/trade
    [8241, 46, "2026-10-24 21:20:30"], // sea_around_us/2026-10-24/fish_catch
    [8242, 52, "2026-11-25 19:41:21"], // idmc/2026-10-27/internal_displacement
    [8243, 58, "2026-12-07 10:10:17"], // energy/2026-10-23/photovoltaic_cost_and_capacity
    [8244, 79, "2026-11-23 23:13:46"], // un/2026-10-27/refugee_data
    [8245, 79, "2026-11-23 23:11:41"], // lgbt_rights/2026-07-15/lgbti_national_policy_dataset
    [8246, 79, "2026-11-23 23:13:47"], // migration/2026-08-03/uk_migration
    [8247, 62, "2026-11-05 15:15:50"], // ophi/2026-11-04/multidimensional_poverty_index
    [8248, 54, "2026-11-05 15:33:22"], // language/2026-09-24/ethnologue
    [8249, 46, "2026-11-13 20:52:34"], // wb/2026-11-06/gender_statistics
    [8250, 79, "2026-11-23 23:13:54"], // wb/2026-11-06/gender_statistics_country_counts
    [8251, 58, "2026-11-26 14:02:36"], // gcp/2026-11-10/global_carbon_budget
    [8252, 58, "2026-11-10 07:48:24"], // energy/2026-11-10/carbon_intensity_of_energy
    [8253, 58, "2026-12-07 10:10:22"], // emissions/2026-11-10/gdp_and_co2_decoupling
    [8254, 58, "2026-12-07 10:10:12"], // minerals/2026-11-09/global_mine_production_by_mineral
    [8255, 58, "2026-12-07 10:10:19"], // minerals/2026-11-09/minerals
    [8256, 58, "2026-11-11 21:16:21"], // climate/2026-11-11/sst
    [8257, 58, "2026-11-11 21:16:22"], // climate/2026-11-11/sst_by_month
    [8258, 58, "2026-12-07 10:10:10"], // climate/2026-11-11/sea_ice_extent_by_decade
    [8259, 79, "2026-11-23 23:05:32"], // climate/2026-11-11/yearly_burned_area
    [8260, 58, "2026-12-07 10:10:10"], // climate/2026-11-11/sea_ice_extent_by_year
    [8261, 58, "2026-11-11 21:16:27"], // climate/2026-11-11/nasa_ozone_hole
    [8262, 58, "2026-12-07 10:10:11"], // climate/2026-11-11/sea_ice_anomalies_by_month
    [8263, 58, "2026-12-07 10:10:17"], // climate/2026-11-11/climate_change_impacts_monthly
    [8264, 58, "2026-12-07 10:10:16"], // climate/2026-11-11/climate_change_impacts_annual
    [8265, 58, "2026-11-26 08:00:40"], // climate/2026-11-11/wildfires_by_year
    [8266, 58, "2026-11-26 08:00:45"], // climate/2026-11-11/weekly_wildfires
    [8267, 58, "2026-11-26 08:00:57"], // climate/2026-11-11/wildfires_by_week
    [8268, 58, "2026-11-26 08:02:17"], // climate/2026-11-11/wildfires_by_week_average
    [8269, 58, "2026-11-11 21:18:11"], // climate/2026-11-11/total_precipitation_annual
    [8270, 58, "2026-11-11 21:20:24"], // climate/2026-11-11/surface_global_monthly_anomaly_all_countries
    [8271, 58, "2026-11-11 21:20:27"], // climate/2026-11-11/surface_temperature
    [8272, 58, "2026-11-11 21:20:30"], // climate/2026-11-11/surface_temperature_monthly
    [8273, 58, "2026-11-11 21:20:31"], // climate/2026-11-11/surface_temperature_anomalies
    [8274, 58, "2026-11-11 21:20:25"], // climate/2026-11-11/surface_temperature_annual_average
    [8275, 58, "2026-11-11 21:20:27"], // climate/2026-11-11/surface_country_level_monthly_anomaly
    [8276, 46, "2026-11-12 22:40:22"], // cdc/2026-11-12/us_causes_of_death_since_1900
    [8277, 79, "2026-11-23 23:15:08"], // health/2026-11-06/polio_cases
    [8278, 79, "2026-11-23 23:13:03"], // health/2026-11-06/polio_deaths
    [8279, 58, "2026-11-17 08:17:43"], // food/2026-11-12/global_hunger_index
    [8280, 79, "2026-11-17 12:33:09"], // oecd/2026-10-28/pisa
    [8281, 52, "2026-11-27 00:23:08"], // democracy/2026-10-23/eiu
    [8282, 62, "2026-11-20 17:32:49"], // artificial_intelligence/2026-11-20/robotaxis
    [8283, 58, "2026-12-07 10:10:20"], // animal_welfare/2026-09-14/chickens_killed_for_eggs
    [8284, 58, "2026-11-26 07:58:24"], // faostat/2026-11-23/faostat_rp
    [8285, 58, "2026-11-26 07:58:29"], // faostat/2026-11-23/faostat_lc
    [8286, 58, "2026-11-26 07:58:32"], // faostat/2026-11-23/faostat_rfn
    [8287, 58, "2026-11-26 07:58:42"], // faostat/2026-11-23/faostat_fs
    [8288, 58, "2026-11-26 07:58:52"], // faostat/2026-11-23/faostat_rl
    [8289, 58, "2026-11-26 07:59:16"], // faostat/2026-11-23/faostat_sdgb
    [8290, 58, "2026-11-26 08:00:37"], // faostat/2026-11-23/faostat_qv
    [8291, 58, "2026-11-26 08:01:05"], // faostat/2026-11-23/faostat_qi
    [8292, 58, "2026-11-26 08:04:55"], // faostat/2026-11-23/faostat_qcl
    [8293, 58, "2026-12-07 10:10:48"], // animal_welfare/2026-11-23/land_animals_killed_for_food
    [8294, 58, "2026-11-26 08:03:40"], // agriculture/2026-11-23/livestock_counts
    [8295, 58, "2026-12-07 10:10:24"], // animal_welfare/2026-11-23/animals_used_for_food
    [8296, 58, "2026-11-26 08:04:01"], // agriculture/2026-11-23/long_term_crop_yields
    [8297, 58, "2026-12-07 10:10:27"], // agriculture/2026-11-23/attainable_yields
    [8298, 58, "2026-11-26 08:16:17"], // faostat/2026-11-23/faostat_fbsc
    [8299, 58, "2026-11-26 08:10:21"], // agriculture/2026-11-23/meat_projections
    [8300, 58, "2026-12-07 10:10:20"], // agriculture/2026-11-23/daily_calories_per_person
    [8301, 58, "2026-12-07 10:10:19"], // agriculture/2026-11-23/decoupling_food_production_and_land_use
    [8302, 58, "2026-12-07 10:10:20"], // agriculture/2026-11-23/long_term_food_and_agriculture_trends
    [8303, 58, "2026-12-07 10:10:20"], // agriculture/2026-11-23/decoupling_food_supply_and_land_use
    [8304, 58, "2026-11-26 08:10:43"], // faostat/2026-11-23/additional_variables
    [8305, 58, "2026-11-26 08:20:11"], // animal_welfare/2026-11-24/number_of_wild_fish_killed_for_food
    [8306, 46, "2026-11-27 08:58:33"], // demography/2026-11-27/births_fertility_national_vs_un
    [8307, 62, "2026-12-01 11:15:07"], // technology/2026-12-01/top500_supercomputers
    [8308, 62, "2026-12-01 12:34:03"], // artificial_intelligence/2026-12-01/nvidia_revenue
    [8309, 62, "2026-12-04 14:53:33"], // oecd/2026-11-24/homelessness
    [8310, 46, "2026-12-05 22:56:00"], // un/2026-12-05/plastic_waste_trade
    [8311, 52, "2026-12-07 22:56:40"], // un/2026-12-07/undp_hdr
    [8312, 46, "2026-12-08 16:23:21"], // cybersecurity/2026-12-08/known_exploited_vulnerabilities
    [8313, 46, "2026-12-08 16:23:22"], // cybersecurity/2026-12-08/us_health_data_breaches
    [8314, 46, "2026-12-08 16:23:22"], // cybersecurity/2026-12-08/microsoft_security_vulnerabilities
    [8315, 46, "2026-12-08 16:23:23"], // cybersecurity/2026-12-08/uk_data_security_incidents
    [8316, 46, "2026-12-08 16:23:25"], // cybersecurity/2026-12-08/cve_records
    [8317, 46, "2026-12-08 16:23:27"], // cybersecurity/2026-12-08/malicious_npm_packages
]

// [dataset id, createdByUserId]
export const DATASET_CREATORS: [number, number][] = [
    [5576, 58], // ggdc/2020-10-01/ggdc_maddison
    [5637, 47], // worldbank_wdi/2022-05-26/wdi
    [5743, 52], // un/2022-07-11/un_wpp
    [5774, 55], // owid/latest/key_indicators
    [5782, 54], // who/2022-07-17/who_vaccination
    [5784, 52], // technology/2022/internet
    [5785, 59], // who/2021-07-01/ghe
    [5790, 54], // who/2022-09-30/ghe
    [5799, 58], // rff/2022-10-11/emissions_weighted_carbon_price
    [5809, 58], // aviation_safety_network/2022-10-14/aviation_statistics
    [5810, 54], // malnutrition/2022-10-18/malnutrition
    [5820, 58], // irena/2022-10-25/renewable_energy_patents
    [5821, 59], // wb/2022-10-29/wb_gender
    [5822, 54], // postnatal_care/2022-09-19/postnatal_care
    [5825, 52], // un/2022-11-29/undp_hdr
    [5826, 52], // demography/2022-11-30/life_expectancy
    [5827, 58], // emdat/2022-11-24/natural_disasters
    [5828, 58], // emdat/2022-11-24/natural_disasters_global_by_type
    [5831, 62], // ggdc/2022-11-28/penn_world_table
    [5839, 52], // health/2022-12-28/deaths_karlinsky
    [5840, 58], // bp/2022-12-28/statistical_review
    [5846, 58], // bp/2022-12-28/fossil_fuel_reserves_production_ratio
    [5850, 58], // unep/2023-01-03/renewable_energy_investments
    [5856, 54], // homicide/2023-01-03/who_mort_db
    [5857, 54], // homicide/2023-01-03/homicide_long_run_omm
    [5858, 58], // energy/2023-01-04/photovoltaic_cost_and_capacity
    [5859, 58], // irena/2023-01-04/renewable_electricity_capacity_by_technology
    [5860, 58], // irena/2023-01-04/renewable_power_generation_costs
    [5861, 58], // papers/2023-01-04/farmer_lafond_2016
    [5863, 62], // growth/2022-12-19/gdp_historical
    [5864, 54], // biodiversity/2023-01-11/cherry_blossom
    [5868, 58], // met_office_hadley_centre/2023-01-17/near_surface_temperature
    [5884, 59], // fasttrack/latest/metaculus__complementary_data
    [5890, 59], // ihme_gbd/2019/gbd_cause
    [5891, 59], // dummy/2020-01-01/dummy
    [5892, 54], // homicide/2023-01-27/unodc
    [5893, 59], // ihme_gbd/2019/gbd_child_mortality
    [5894, 59], // ihme_gbd/2019/gbd_prevalence
    [5895, 54], // un/2023-01-24/un_sdg
    [5897, 59], // fasttrack/2022-11-29/ai_index
    [5898, 59], // fasttrack/2022-02-28/nuclear_warhead_inventories
    [5899, 58], // energy/2023-02-20/fossil_fuel_production
    [5900, 58], // energy/2023-02-20/primary_energy_consumption
    [5901, 58], // energy/2023-02-20/global_primary_energy
    [5902, 58], // energy/2023-02-20/uk_historical_electricity
    [5903, 58], // energy/2023-02-20/electricity_mix
    [5904, 58], // bp/2023-02-20/energy_mix
    [5912, 52], // nasa/2023-03-06/ozone_hole_area
    [5915, 46], // technology/2023-03-06/mobile_money
    [5916, 46], // technology/2023-03-09/microprocessor_trend
    [5917, 52], // who/2023-03-09/gho_suicides
    [5920, 46], // bls/2023-03-10/us_consumer_prices
    [5921, 46], // who/2023-03-13/vehicles
    [5923, 46], // technology/2023-03-16/hcctad
    [5924, 54], // happiness/2023-03-20/happiness
    [5925, 52], // unep/2023-03-17/consumption_controlled_substances
    [5930, 54], // ihme_gbd/2023-03-29/gbd_drug_disorders
    [5932, 58], // faostat/2023-02-22/faostat_tcl
    [5933, 58], // faostat/2023-02-22/faostat_qv
    [5934, 58], // faostat/2023-02-22/faostat_rl
    [5935, 58], // faostat/2023-02-22/faostat_rfn
    [5936, 58], // faostat/2023-02-22/faostat_ep
    [5937, 58], // faostat/2023-02-22/faostat_el
    [5938, 58], // faostat/2023-02-22/faostat_fbsc
    [5939, 58], // faostat/2023-02-22/faostat_fs
    [5940, 58], // faostat/2023-02-22/faostat_rp
    [5941, 58], // faostat/2023-02-22/faostat_ic
    [5942, 58], // faostat/2023-02-22/faostat_sdgb
    [5943, 58], // faostat/2023-02-22/faostat_wcad
    [5944, 58], // faostat/2023-02-22/faostat_esb
    [5945, 58], // faostat/2023-02-22/faostat_ek
    [5946, 58], // faostat/2023-02-22/faostat_ti
    [5947, 58], // faostat/2023-02-22/faostat_fa
    [5948, 58], // faostat/2023-02-22/faostat_emn
    [5949, 58], // faostat/2023-02-22/faostat_qi
    [5950, 58], // faostat/2023-02-22/faostat_ef
    [5951, 58], // faostat/2023-02-22/faostat_ei
    [5952, 58], // faostat/2023-02-22/faostat_lc
    [5953, 58], // faostat/2023-02-22/faostat_rfb
    [5954, 58], // faostat/2023-02-22/faostat_gn
    [5955, 58], // faostat/2023-02-22/faostat_rt
    [5956, 58], // faostat/2023-02-22/faostat_qcl
    [5957, 58], // faostat/2023-02-22/faostat_scl
    [5958, 58], // faostat/2023-02-22/faostat_fo
    [5959, 52], // demography/2023-03-30/population
    [5961, 54], // who/2023-04-03/flu_vaccine_policy
    [5963, 52], // demography/2023-03-31/population
    [5965, 54], // who/2023-04-03/flu_elderly
    [5966, 52], // demography/2023-04-07/population_education_wittgenstein
    [5967, 58], // faostat/2023-02-22/additional_variables
    [5971, 58], // aviation_safety_network/2023-04-18/aviation_statistics
    [5972, 52], // demography/2023-04-14/population_density
    [5974, 58], // agriculture/2023-04-20/long_term_wheat_yields
    [5976, 58], // agriculture/2023-04-21/uk_long_term_yields
    [5978, 52], // health/2023-04-19/wgm_mental_health
    [5979, 52], // health/2023-04-26/wgm_2018
    [5989, 46], // imf/2023-05-02/world_economic_outlook
    [5990, 58], // gcp/2023-04-28/global_carbon_budget
    [5994, 58], // emissions/2023-05-02/national_contributions
    [5996, 52], // oecd/2023-05-01/health_pharma_market
    [5997, 52], // wb/2023-04-30/income_groups
    [6002, 54], // ihme/2023-05-09/sdg
    [6008, 52], // health/2023-05-04/global_wellbeing
    [6009, 52], // ihme_gbd/2023-05-15/gbd_mental_health_prevalence_rate
    [6010, 62], // wb/2023-05-12/women_business_law_additional
    [6012, 46], // research_development/2023-05-25/us_patents
    [6013, 58], // papers/2023-05-26/wuepper_et_al_2020
    [6014, 72], // tourism/2023-05-23/unwto_gdp
    [6015, 72], // tourism/2023-05-23/unwto_environment
    [6016, 72], // tourism/2023-05-11/unwto
    [6017, 72], // itopf/2023-05-18/oil_spills
    [6018, 72], // oecd/2023-05-19/co2_air_transport
    [6019, 58], // papers/2023-05-26/ray_et_al_2019
    [6020, 58], // agriculture/2023-05-26/attainable_yields
    [6023, 58], // agriculture/2023-05-30/long_term_crop_yields
    [6026, 58], // energy/2023-06-01/fossil_fuel_production
    [6027, 58], // energy/2023-06-01/global_primary_energy
    [6028, 58], // energy/2023-06-01/electricity_mix
    [6029, 58], // energy/2023-06-01/primary_energy_consumption
    [6030, 58], // energy/2023-06-01/uk_historical_electricity
    [6031, 54], // who/2023-06-01/cholera
    [6032, 62], // oecd/2023-06-06/income_distribution_database
    [6033, 58], // usda_ers/2023-06-07/food_expenditure_in_us
    [6034, 58], // usda_ers/2023-06-07/food_expenditure
    [6035, 58], // agriculture/2023-05-30/attainable_yields
    [6036, 46], // space/2023-06-09/exoplanets
    [6037, 59], // papers/2023-06-06/wheat_prices
    [6038, 59], // papers/2023-06-07/commodity_prices
    [6039, 46], // space/2023-06-09/space_track
    [6040, 58], // faostat/2023-06-12/faostat_esb
    [6041, 58], // faostat/2023-06-12/faostat_tcl
    [6042, 58], // faostat/2023-06-12/faostat_rp
    [6043, 58], // faostat/2023-06-12/faostat_qi
    [6044, 58], // faostat/2023-06-12/faostat_qcl
    [6045, 58], // faostat/2023-06-12/faostat_lc
    [6046, 58], // faostat/2023-06-12/faostat_fbsc
    [6047, 58], // faostat/2023-06-12/faostat_rfn
    [6048, 58], // faostat/2023-06-12/faostat_ek
    [6049, 58], // faostat/2023-06-12/faostat_sdgb
    [6050, 58], // faostat/2023-06-12/faostat_emn
    [6051, 58], // faostat/2023-06-12/faostat_el
    [6052, 58], // faostat/2023-06-12/faostat_ef
    [6053, 58], // faostat/2023-06-12/faostat_ep
    [6054, 58], // faostat/2023-06-12/faostat_fa
    [6055, 58], // faostat/2023-06-12/faostat_ic
    [6056, 58], // faostat/2023-06-12/faostat_scl
    [6057, 58], // faostat/2023-06-12/faostat_gn
    [6058, 58], // faostat/2023-06-12/faostat_rfb
    [6059, 58], // faostat/2023-06-12/faostat_ei
    [6060, 58], // faostat/2023-06-12/faostat_fs
    [6061, 58], // faostat/2023-06-12/faostat_ti
    [6062, 58], // faostat/2023-06-12/faostat_rl
    [6063, 58], // faostat/2023-06-12/faostat_wcad
    [6064, 58], // faostat/2023-06-12/faostat_qv
    [6065, 58], // faostat/2023-06-12/faostat_rt
    [6066, 58], // faostat/2023-06-12/faostat_cahd
    [6067, 58], // faostat/2023-06-12/faostat_fo
    [6068, 59], // excess_mortality/latest/excess_mortality_economist
    [6069, 58], // demography/2023-06-12/population_density
    [6070, 58], // agriculture/2023-06-12/long_term_crop_yields
    [6071, 58], // agriculture/2023-06-12/attainable_yields
    [6072, 52], // ihme_gbd/2023-06-14/prevalence_dalys_world
    [6073, 54], // unicef/2023-06-16/diarrhea
    [6079, 72], // artificial_intelligence/2023-06-07/monmouth_poll
    [6080, 72], // artificial_intelligence/2023-06-08/yougov_job_automation
    [6081, 72], // artificial_intelligence/2023-06-08/yougov_robots
    [6082, 72], // artificial_intelligence/2023-06-08/yougov_jobs
    [6083, 72], // artificial_intelligence/2023-06-08/yougov_end_of_humanity
    [6084, 72], // artificial_intelligence/2023-06-14/ai_adoption
    [6085, 72], // artificial_intelligence/2023-06-14/ai_job_postings
    [6086, 72], // artificial_intelligence/2023-06-14/ai_companies
    [6087, 72], // artificial_intelligence/2023-06-14/ai_all_conferences
    [6088, 72], // artificial_intelligence/2023-06-14/ai_bills
    [6089, 72], // artificial_intelligence/2023-06-14/ai_employers
    [6090, 72], // artificial_intelligence/2023-06-14/ai_github
    [6091, 72], // artificial_intelligence/2023-06-14/ai_deepfakes
    [6092, 72], // artificial_intelligence/2023-06-14/papers_with_code_math_code_language
    [6093, 72], // artificial_intelligence/2023-06-14/papers_with_code_imagenet
    [6094, 72], // artificial_intelligence/2023-06-14/papers_with_code_atari
    [6095, 72], // artificial_intelligence/2023-06-14/ai_corporate_investment
    [6096, 59], // worldbank_wdi/2023-05-29/wdi
    [6098, 72], // artificial_intelligence/2023-06-26/ai_wrp_2021
    [6099, 54], // who/2023-06-30/guinea_worm
    [6100, 72], // artificial_intelligence/2023-06-14/ai_incidents
    [6101, 72], // artificial_intelligence/2023-06-14/ai_robots
    [6102, 72], // artificial_intelligence/2023-06-14/papers_with_code_benchmarks
    [6103, 72], // artificial_intelligence/2023-06-14/papers_with_code_benchmarks_state_of_the_art
    [6105, 72], // artificial_intelligence/2023-06-14/ai_gender_representation
    [6106, 72], // artificial_intelligence/2023-06-14/ai_private_investment
    [6107, 72], // artificial_intelligence/2023-06-26/ai_wrp_2021_grouped
    [6108, 52], // demography/2023-07-03/world_population_comparison
    [6109, 72], // artificial_intelligence/2023-06-21/epoch
    [6110, 72], // artificial_intelligence/2023-06-21/epoch_aggregates
    [6111, 52], // demography/2023-07-03/population_doubling_times
    [6112, 72], // artificial_intelligence/2023-06-14/ai_national_strategy
    [6113, 54], // homicide/2023-07-04/unodc
    [6114, 72], // wvs/2023-06-25/longitudinal_wvs
    [6115, 58], // irena/2023-06-26/renewable_electricity_capacity
    [6116, 58], // irena/2023-06-26/renewable_electricity_capacity_by_technology
    [6117, 58], // energy_institute/2023-06-26/statistical_review_of_world_energy
    [6118, 72], // artificial_intelligence/2023-07-07/semiconductors_cset
    [6119, 52], // war/2023-06-26/ucdp
    [6123, 54], // who/2023-07-13/autopsy
    [6124, 59], // covid/latest/google_mobility_trends
    [6125, 62], // ophi/2023-07-05/multidimensional_poverty_index
    [6126, 72], // artificial_intelligence/2023-07-12/epoch_llms
    [6127, 72], // artificial_intelligence/2023-06-14/ai_phds
    [6128, 58], // energy/2023-07-10/fossil_fuel_reserves_production_ratio
    [6129, 58], // energy/2023-07-10/global_primary_energy
    [6130, 58], // energy/2023-07-10/energy_mix
    [6131, 58], // energy/2023-07-10/fossil_fuel_production
    [6132, 58], // energy/2023-07-10/primary_energy_consumption
    [6133, 58], // energy/2023-07-10/electricity_mix
    [6134, 58], // energy/2023-07-10/uk_historical_electricity
    [6135, 52], // war/2023-07-14/mars
    [6136, 58], // irena/2023-06-26/renewable_power_generation_costs
    [6137, 58], // papers/2023-07-10/farmer_lafond_2016
    [6138, 58], // energy/2023-07-10/photovoltaic_cost_and_capacity
    [6139, 58], // gcp/2023-07-10/global_carbon_budget
    [6140, 59], // covid/latest/yougov_imperial_behavior_tracker_composite
    [6141, 59], // covid/latest/sweden
    [6142, 59], // covid/latest/sequencing
    [6143, 59], // covid/latest/vaccinations_by_manufacturer
    [6144, 59], // covid/latest/vaccinations_us
    [6145, 59], // covid/latest/variants
    [6146, 59], // covid/latest/hospital_and_icu
    [6147, 59], // covid/latest/john_hopkins_university
    [6148, 59], // covid/latest/vaccinations_by_age_group
    [6149, 59], // covid/latest/government_response_oxbsg
    [6150, 59], // covid/latest/testing_time_series
    [6151, 59], // covid/latest/uk_covid_data
    [6152, 59], // covid/latest/ecdc
    [6153, 59], // covid/latest/vaccinations
    [6154, 59], // covid/latest/decoupling_metrics
    [6155, 59], // covid/latest/cases_and_deaths_who
    [6156, 72], // terrorism/2023-07-20/global_terrorism_database
    [6157, 58], // wb/2023-07-24/food_prices_for_nutrition
    [6159, 52], // war/2023-07-20/brecke
    [6160, 54], // ihme_gbd/2019/gbd_mental_health
    [6161, 59], // ihme_gbd/2019/gbd_risk
    [6164, 52], // war/2023-07-21/prio_v31
    [6165, 52], // war/2023-07-26/cow
    [6166, 58], // animal_welfare/2023-08-01/global_hen_inventory
    [6168, 54], // who/2023-08-01/mortality_database
    [6169, 58], // animal_welfare/2023-08-01/uk_egg_statistics
    [6170, 72], // artificial_intelligence/2023-07-25/cset
    [6171, 58], // animal_welfare/2023-08-03/share_of_cage_free_eggs
    [6172, 54], // who/2023-08-04/icd_codes
    [6175, 58], // animal_welfare/2023-08-08/farmed_finfishes_used_for_food
    [6176, 52], // war/2023-08-08/cow_mid
    [6177, 59], // oecd/2018-03-11/road_deaths_and_injuries
    [6178, 52], // un/2023-08-10/comtrade_pandemics
    [6179, 54], // oecd/2023-08-11/road_accidents
    [6180, 52], // health/2023-08-09/unaids
    [6184, 72], // education/2023-08-14/oecd_education
    [6185, 72], // education/2023-08-09/clio_infra_education
    [6186, 58], // animal_welfare/2023-08-14/number_of_farmed_fish
    [6187, 58], // animal_welfare/2023-08-15/number_of_farmed_decapod_crustaceans
    [6188, 52], // who/2023-08-14/avian_influenza_ah5n1
    [6189, 52], // health/2023-08-14/avian_influenza_h5n1_kucharski
    [6190, 58], // animal_welfare/2023-08-16/number_of_wild_fish_killed_for_food
    [6191, 52], // health/2023-08-16/deaths_karlinsky
    [6192, 52], // war/2023-08-15/mie
    [6193, 54], // un/2023-08-16/un_sdg
    [6194, 72], // wb/2023-07-10/education
    [6195, 72], // education/2023-07-17/education_lee_lee
    [6196, 72], // education/2023-07-17/education_barro_lee_projections
    [6205, 58], // dummy/2020-01-01/dummy_full
    [6208, 54], // un/2023-08-16/igme
    [6209, 59], // biodiversity/2022/living_planet_index
    [6210, 58], // animal_welfare/2023-09-01/chick_culling_laws
    [6214, 62], // wid/2023-08-24/world_inequality_database
    [6215, 62], // lis/2023-08-30/luxembourg_income_study
    [6216, 58], // animal_welfare/2023-09-05/bullfighting_laws
    [6217, 58], // animal_welfare/2023-09-08/fur_laws
    [6220, 54], // un/2023-09-19/long_run_child_mortality
    [6221, 52], // war/2023-09-21/mars
    [6222, 52], // war/2023-09-21/cow
    [6223, 52], // war/2023-09-21/prio_v31
    [6224, 52], // war/2023-09-21/brecke
    [6225, 52], // war/2023-09-21/cow_mid
    [6226, 52], // war/2023-09-21/mie
    [6227, 52], // war/2023-09-21/ucdp
    [6228, 72], // ilostat/2023-09-19/employment
    [6229, 72], // ilostat/2023-09-19/average_work_hours
    [6230, 72], // ilostat/2023-09-19/unemployment
    [6231, 52], // hmd/2023-09-19/hmd
    [6232, 54], // gapminder/2023-09-22/total_fertility_rate
    [6233, 52], // war/2023-09-27/peace_diehl
    [6234, 58], // emdat/2023-09-20/natural_disasters
    [6235, 58], // emdat/2023-09-20/natural_disasters_global_by_type
    [6236, 72], // oecd/2023-09-21/plastic_use_application
    [6237, 72], // oecd/2023-09-21/plastic_aquatic_leakage_projections
    [6238, 72], // oecd/2023-09-21/plastic_waste_2019
    [6239, 72], // oecd/2023-09-21/plastic_use_polymer
    [6240, 72], // oecd/2023-09-21/plastic_environment_leakage_projections
    [6241, 72], // oecd/2023-09-21/plastic_fate_regions_projections
    [6242, 72], // oecd/2023-09-21/plastic_aquatic_leakage
    [6243, 72], // oecd/2023-09-21/plastic_use_projections
    [6244, 72], // oecd/2023-09-21/plastic_fate_regions
    [6245, 72], // plastic_waste/2023-09-26/geyer_2017
    [6246, 72], // oecd/2023-09-21/plastic_emissions
    [6247, 62], // ahdi/2023-09-08/augmented_hdi
    [6249, 59], // education/2017-09-30/public_expenditure
    [6250, 59], // education/2018-04-18/literacy_rates
    [6251, 52], // demography/2023-09-27/survivor_percentiles
    [6252, 52], // countries/2023-09-29/cow_ssm
    [6253, 52], // countries/2023-10-01/isd
    [6254, 52], // countries/2023-10-01/gleditsch
    [6255, 59], // agriculture/2023-10-04/share_of_agriculture_in_gdp
    [6256, 72], // oecd/2023-09-21/plastic_waste_2019_by_polymer
    [6257, 52], // demography/2023-10-04/gini_le
    [6258, 59], // harvard/2023-09-18/colonial_dates_dataset
    [6260, 52], // demography/2023-10-04/life_tables
    [6261, 52], // demography/2023-10-03/phi_gender_le
    [6262, 58], // gcp/2023-09-28/global_carbon_budget
    [6263, 72], // un/2023-10-09/plastic_waste
    [6264, 54], // ihme_gbd/2023-10-04/leading_causes_child_deaths
    [6265, 72], // statins/2023-10-05/bmj_2022
    [6266, 72], // statins/2023-10-05/lancet_2022
    [6267, 58], // emissions/2023-10-10/net_zero_tracker
    [6268, 59], // wb/2022-10-03/world_bank_pip
    [6269, 52], // oecd/2023-10-11/life_expectancy_birth
    [6270, 52], // demography/2023-10-10/life_expectancy
    [6271, 72], // cardiovascular_diseases/2023-10-10/esc
    [6272, 58], // dummy/2023-10-12/dummy_monster
    [6273, 72], // who/2023-10-13/medical_devices_atlas
    [6274, 58], // met_office_hadley_centre/2023-10-18/near_surface_temperature
    [6275, 62], // state_capacity/2023-10-19/state_capacity_dataset
    [6276, 58], // rff/2023-10-19/world_carbon_pricing
    [6277, 58], // rff/2023-10-19/emissions_weighted_carbon_price
    [6278, 52], // demography/2023-10-20/broken_limits_le
    [6279, 58], // emissions/2023-10-24/emission_factors
    [6280, 58], // animal_welfare/2023-10-24/fur_laws
    [6281, 52], // war/2023-10-24/ucdp_prio
    [6282, 62], // un/2023-10-30/un_members
    [6283, 72], // artificial_intelligence/latest/epoch
    [6284, 72], // artificial_intelligence/latest/epoch_aggregates_approach
    [6285, 72], // artificial_intelligence/latest/epoch_aggregates_domain
    [6286, 72], // artificial_intelligence/latest/epoch_aggregates_affiliation
    [6287, 72], // who/2023-11-01/who_statins
    [6288, 54], // biodiversity/2023-08-14/iucn_animal
    [6289, 58], // climate_watch/2023-10-31/emissions_by_sector
    [6290, 72], // cardiovascular_diseases/2023-11-01/deaths_from_cardiovascular_diseases_vs_other
    [6291, 58], // emissions/2023-11-06/global_warming_potential_factors
    [6292, 52], // demography/2023-11-08/le_sex_gap_age_contribution
    [6293, 52], // demography/2023-11-08/modal_age_death
    [6294, 62], // unu_wider/2023-11-01/government_revenue_dataset
    [6295, 54], // papers/2023-11-21/snakebite
    [6296, 62], // state_capacity/2023-11-20/information_capacity_dataset
    [6297, 62], // wb/2023-11-21/worldwide_bureaucracy_indicators
    [6298, 58], // emissions/2023-11-23/national_contributions
    [6299, 46], // imf/2023-11-02/world_economic_outlook
    [6300, 59], // wb/2022-10-03/extreme_poverty_by_region
    [6301, 46], // technology/2023-11-28/dna_sequencing
    [6302, 54], // tuberculosis/2023-11-27/burden_estimates
    [6303, 62], // survey/2023-08-04/trust_surveys
    [6304, 62], // ivs/2023-11-27/integrated_values_survey
    [6306, 54], // tuberculosis/2023-11-27/budget
    [6307, 58], // gcp/2023-12-05/global_carbon_budget
    [6308, 54], // tuberculosis/2023-11-27/drug_resistance_surveillance
    [6310, 54], // tuberculosis/2023-11-27/burden_disaggregated
    [6311, 54], // tuberculosis/2023-11-27/laboratories
    [6312, 54], // tuberculosis/2023-11-27/latent
    [6313, 54], // tuberculosis/2023-11-27/outcomes
    [6314, 54], // tuberculosis/2023-11-27/expenditure
    [6315, 54], // tuberculosis/2023-11-27/notifications
    [6316, 59], // iucn/2022-12-08/threatened_and_evaluated_species
    [6317, 54], // tuberculosis/2023-11-27/unhlm_commitments
    [6318, 54], // tuberculosis/2023-11-27/outcomes_disagg
    [6319, 72], // oecd/2023-12-06/pisa
    [6320, 58], // papers/2023-12-12/farmer_lafond_2016
    [6321, 58], // energy_institute/2023-12-12/statistical_review_of_world_energy
    [6322, 58], // energy/2023-12-12/electricity_mix
    [6323, 58], // energy/2023-12-12/energy_mix
    [6324, 58], // energy/2023-12-12/uk_historical_electricity
    [6325, 58], // energy/2023-12-12/global_primary_energy
    [6326, 58], // irena/2023-12-12/renewable_energy_patents
    [6327, 59], // wb/2017-04-16/world_gdp
    [6328, 59], // gapminder/2019-05-25/fertility_rate
    [6329, 58], // irena/2023-12-12/renewable_power_generation_costs
    [6330, 58], // irena/2023-12-12/renewable_electricity_capacity
    [6331, 58], // irena/2023-12-12/renewable_electricity_capacity_by_technology
    [6332, 58], // energy/2023-12-12/fossil_fuel_reserves_production_ratio
    [6333, 58], // energy/2023-12-12/fossil_fuel_production
    [6334, 59], // regions/latest/regions
    [6335, 72], // education/2023-12-15/wittgenstein_center
    [6336, 58], // energy/2023-12-12/primary_energy_consumption
    [6337, 58], // energy/2023-12-12/photovoltaic_cost_and_capacity
    [6338, 58], // unep/2023-12-12/renewable_energy_investments
    [6339, 58], // gcp/2023-12-12/global_carbon_budget
    [6340, 52], // demography/2023-12-20/population_fariss
    [6341, 62], // moatsos/2023-10-09/moatsos_historical_poverty
    [6342, 46], // space/2024-01-03/near_earth_asteroids
    [6343, 72], // wb/2023-12-29/gender_statistics
    [6344, 46], // space/2024-01-04/object_launches
    [6345, 52], // hyde/2024-01-02/all_indicators
    [6346, 58], // war/2024-01-09/status_of_world_nuclear_forces
    [6347, 58], // war/2024-01-09/nuclear_weapons_inventories
    [6348, 62], // growth/2024-01-04/gdp_historical
    [6349, 58], // war/2024-01-08/strategic_nuclear_forces
    [6350, 58], // war/2024-01-11/nuclear_weapons_proliferation
    [6351, 58], // war/2024-01-15/nuclear_weapons_tests
    [6352, 72], // climate/2023-12-20/surface_temperature
    [6353, 72], // climate/2023-12-20/surface_temperature_anomalies
    [6354, 72], // climate/2023-12-20/surface_temperature_monthly
    [6355, 72], // climate/2023-12-20/surface_temperature_annual_average
    [6356, 72], // climate/2023-12-20/surface_global_monthly_anomaly
    [6357, 58], // war/2024-01-23/nuclear_weapons_treaties
    [6358, 58], // war/2024-01-23/nuclear_weapons_treaties_country_counts
    [6359, 58], // war/2024-01-25/nuclear_weapons_tests
    [6360, 72], // un/2024-01-17/urban_agglomerations_definition
    [6361, 72], // un/2024-01-17/urban_agglomerations_largest_cities
    [6362, 72], // un/2024-01-17/urbanization_urban_rural
    [6363, 72], // un/2024-01-17/urban_agglomerations_size_class
    [6364, 72], // un/2024-01-17/urban_agglomerations_300k
    [6365, 58], // war/2024-01-30/strategic_nuclear_forces
    [6366, 72], // urbanization/2024-01-26/ghsl_degree_of_urbanisation
    [6367, 62], // wb/2024-01-17/world_bank_pip_2011ppp
    [6368, 62], // wb/2024-01-17/world_bank_pip_2017ppp
    [6369, 54], // biodiversity/2024-01-25/cherry_blossom
    [6370, 72], // un/2024-01-17/urban_agglomerations_capitals
    [6371, 72], // un/2024-01-17/urban_agglomerations_definition_count
    [6372, 52], // demography/2024-01-25/population
    [6373, 72], // artificial_intelligence/2024-01-30/yougov_job_automation
    [6374, 72], // artificial_intelligence/2024-01-30/yougov_robots
    [6375, 58], // climate/latest/surface_temperature_analysis
    [6377, 72], // artificial_intelligence/2024-02-05/chess
    [6378, 58], // climate/2024-01-31/climate_change_impacts_annual
    [6379, 58], // climate/2024-01-31/climate_change_impacts_monthly
    [6380, 54], // wash/2024-01-06/who
    [6383, 58], // faostat/2023-06-12/additional_variables
    [6384, 72], // un/2024-02-14/sdgs_urbanization
    [6385, 72], // artificial_intelligence/2024-02-15/epoch_llms
    [6386, 54], // wash/2024-01-04/nutrients
    [6387, 54], // wash/2024-02-15/bathing_water
    [6393, 72], // climate/2024-02-19/monthly_burned_area
    [6394, 72], // climate/2024-02-19/yearly_burned_area
    [6395, 72], // climate/2024-02-19/monthly_fire_emissions
    [6396, 72], // climate/2024-02-19/yearly_fire_emissions
    [6398, 62], // oecd/2024-02-23/health_expenditure
    [6399, 58], // met_office_hadley_centre/2024-03-04/near_surface_temperature
    [6400, 72], // climate/latest/weekly_wildfires
    [6401, 72], // climate/latest/wildfires_by_year
    [6402, 72], // climate/latest/wildfires_by_week
    [6403, 59], // who/2024-01-03/gho
    [6404, 58], // climate/2024-03-11/climate_change_impacts_annual
    [6405, 58], // climate/2024-03-11/climate_change_impacts_monthly
    [6406, 58], // wb/2024-03-11/income_groups
    [6407, 59], // who/2024-02-14/gho_suicides
    [6408, 52], // democracy/2024-03-07/bmr
    [6409, 54], // un/2024-03-14/un_wpp_most
    [6413, 62], // cedlas/2024-03-08/sedlac
    [6416, 72], // who/2024-03-24/self_inflicted_injuries
    [6417, 58], // faostat/2024-03-14/faostat_cahd
    [6418, 58], // faostat/2024-03-14/faostat_fa
    [6419, 58], // faostat/2024-03-14/faostat_ic
    [6420, 58], // faostat/2024-03-14/faostat_ei
    [6421, 58], // faostat/2024-03-14/faostat_ek
    [6422, 58], // faostat/2024-03-14/faostat_lc
    [6423, 58], // faostat/2024-03-14/faostat_fs
    [6424, 58], // faostat/2024-03-14/faostat_esb
    [6425, 58], // faostat/2024-03-14/faostat_rfb
    [6426, 58], // faostat/2024-03-14/faostat_rfn
    [6427, 58], // faostat/2024-03-14/faostat_rp
    [6428, 58], // faostat/2024-03-14/faostat_rt
    [6429, 58], // faostat/2024-03-14/faostat_rl
    [6430, 58], // faostat/2024-03-14/faostat_emn
    [6431, 58], // faostat/2024-03-14/faostat_qi
    [6432, 58], // faostat/2024-03-14/faostat_sdgb
    [6433, 58], // faostat/2024-03-14/faostat_fo
    [6434, 58], // faostat/2024-03-14/faostat_qv
    [6435, 58], // faostat/2024-03-14/faostat_qcl
    [6436, 58], // faostat/2024-03-14/faostat_scl
    [6437, 58], // faostat/2024-03-14/faostat_tcl
    [6438, 58], // faostat/2024-03-14/faostat_ti
    [6439, 58], // faostat/2024-03-14/faostat_fbsc
    [6440, 58], // faostat/2024-03-14/additional_variables
    [6441, 72], // artificial_intelligence/2024-03-22/papers_with_code_math
    [6442, 72], // artificial_intelligence/2024-03-22/papers_with_code_language
    [6443, 72], // artificial_intelligence/2024-03-22/papers_with_code_coding
    [6444, 72], // missing_data/2024-03-26/who_neuropsychiatric_conditions
    [6445, 72], // missing_data/2024-03-26/children_out_of_school
    [6446, 72], // missing_data/2024-03-26/who_md_suicides
    [6447, 59], // fasttrack/latest/tomitaka_2018
    [6449, 58], // papers/2024-03-26/wuepper_et_al_2020
    [6450, 58], // usda_ers/2024-03-26/food_expenditure_in_us
    [6451, 58], // usda_ers/2024-03-26/food_expenditure
    [6452, 58], // wb/2024-03-26/food_prices_for_nutrition
    [6453, 58], // agriculture/2024-03-26/long_term_crop_yields
    [6454, 58], // agriculture/2024-03-26/attainable_yields
    [6455, 58], // survey/2024-04-01/dietary_choices_uk
    [6456, 58], // health/2024-04-02/organ_donation_and_transplantation
    [6457, 72], // artificial_intelligence/2024-04-02/dynabench
    [6458, 72], // health/2024-03-21/gmh_countdown
    [6464, 58], // emissions/2024-04-08/national_contributions
    [6465, 62], // oecd/2024-04-10/income_distribution_database
    [6468, 62], // wb/2024-03-27/world_bank_pip_2011ppp
    [6469, 62], // wb/2024-03-27/world_bank_pip_2017ppp
    [6471, 58], // climate/2024-04-17/climate_change_impacts_annual
    [6472, 58], // climate/2024-04-17/climate_change_impacts_monthly
    [6473, 54], // who/2024-04-08/polio
    [6474, 54], // health/2024-04-12/polio_free_countries
    [6475, 52], // un/2024-04-09/undp_hdr
    [6476, 58], // emdat/2024-04-11/natural_disasters_global_by_type
    [6477, 58], // emdat/2024-04-11/natural_disasters
    [6479, 54], // who/2024-04-22/polio_vaccine_schedule
    [6481, 52], // democracy/2024-03-07/vdem
    [6488, 52], // who/2024-04-26/avian_influenza_ah5n1
    [6490, 54], // health/2024-04-22/gpei_funding
    [6491, 52], // democracy/2024-05-01/ert
    [6492, 62], // ggdc/2024-04-26/maddison_project_database
    [6493, 62], // growth/2024-04-29/gdp_historical
    [6497, 58], // regions/2023-01-01/regions
    [6499, 46], // imf/2024-05-02/world_economic_outlook
    [6500, 58], // emdat/2024-04-11/natural_disasters_global_by_deaths
    [6501, 58], // emdat/2024-04-11/natural_disasters_impact
    [6502, 58], // energy/2024-05-08/fossil_fuel_reserves_production_ratio
    [6503, 58], // energy/2024-05-08/primary_energy_consumption
    [6504, 58], // energy/2024-05-08/global_primary_energy
    [6505, 58], // energy/2024-05-08/photovoltaic_cost_and_capacity
    [6506, 58], // energy/2024-05-08/fossil_fuel_production
    [6507, 58], // energy/2024-05-08/energy_mix
    [6508, 58], // energy/2024-05-08/uk_historical_electricity
    [6509, 58], // energy/2024-05-08/electricity_mix
    [6510, 62], // oecd/2024-04-30/affordable_housing_database
    [6512, 46], // technology/2024-05-13/computer_memory_storage
    [6513, 52], // democracy/2024-05-09/lexical_index
    [6514, 58], // noaa_ncei/2024-05-09/natural_hazards
    [6515, 54], // forests/2024-05-08/ifl
    [6516, 52], // democracy/2024-05-13/polity
    [6517, 46], // bls/2024-05-16/us_consumer_prices
    [6518, 62], // growth/2024-05-16/gdp_historical
    [6519, 52], // democracy/2024-05-16/fh
    [6520, 58], // met_office_hadley_centre/2024-05-20/near_surface_temperature
    [6521, 58], // climate/2024-05-20/climate_change_impacts_annual
    [6522, 58], // climate/2024-05-20/climate_change_impacts_monthly
    [6524, 46], // who/2024-05-20/vehicles
    [6525, 54], // neglected_tropical_diseases/2024-05-18/funding
    [6526, 54], // neglected_tropical_diseases/2024-05-02/schistosomiasis
    [6527, 54], // neglected_tropical_diseases/2024-05-02/lymphatic_filariasis
    [6528, 54], // neglected_tropical_diseases/2024-05-02/soil_transmitted_helminthiases
    [6529, 52], // democracy/2024-05-21/bti
    [6530, 52], // democracy/2024-05-22/claassen_mood
    [6531, 52], // democracy/2024-05-22/claassen_satisfaction
    [6532, 52], // democracy/2024-05-22/eiu
    [6533, 52], // news/2024-05-08/guardian_mentions
    [6534, 58], // animal_welfare/2024-05-20/animals_used_for_food
    [6535, 54], // ihme_gbd/2024-05-20/impairments
    [6536, 52], // news/2024-05-23/gdelt_v2
    [6538, 62], // wid/2024-05-24/world_inequality_database
    [6539, 52], // who/latest/avian_influenza_ah5n1
    [6541, 58], // agriculture/2024-05-23/daily_calories_per_person
    [6542, 46], // technology/2024-05-30/mobile_money
    [6543, 59], // worldbank_wdi/2024-05-20/wdi
    [6544, 52], // nasa/2024-05-31/ozone_hole_area
    [6545, 54], // ihme_gbd/2024-05-20/gbd_mental_health
    [6546, 54], // ihme_gbd/2024-05-20/gbd_incidence
    [6547, 54], // ihme_gbd/2024-05-20/gbd_prevalence
    [6548, 54], // ihme_gbd/2024-05-20/gbd_cause_dalys
    [6549, 54], // ihme_gbd/2024-05-20/gbd_cause
    [6550, 58], // animal_welfare/2024-06-04/bullfighting_laws
    [6551, 58], // aviation_safety_network/2024-06-05/aviation_statistics
    [6553, 72], // artificial_intelligence/2024-06-06/epoch_compute_cost
    [6554, 72], // wb/2024-06-10/gender_statistics
    [6555, 79], // smoking/2024-05-30/cigarette_sales
    [6556, 62], // lgbt_rights/2024-06-03/equaldex
    [6557, 72], // artificial_intelligence/2024-06-03/epoch
    [6558, 72], // artificial_intelligence/2024-06-03/epoch_aggregates_affiliation
    [6559, 72], // artificial_intelligence/2024-06-03/epoch_aggregates_countries
    [6560, 72], // artificial_intelligence/2024-06-03/epoch_aggregates_organizations
    [6561, 72], // artificial_intelligence/2024-06-03/epoch_aggregates_domain
    [6562, 54], // ihme_gbd/2024-06-10/leading_causes_deaths
    [6563, 52], // health/2024-06-11/isaps_plastic_surgery
    [6565, 62], // lgbt_rights/2024-06-11/criminalization_mignot
    [6569, 62], // pew/2024-06-03/same_sex_marriage
    [6570, 62], // imf/2024-06-12/public_finances_modern_history
    [6571, 72], // artificial_intelligence/2024-06-19/epoch_compute_intensive
    [6572, 72], // artificial_intelligence/2024-06-19/epoch_compute_intensive_organizations
    [6573, 72], // artificial_intelligence/2024-06-19/epoch_compute_intensive_countries
    [6574, 72], // artificial_intelligence/2024-06-19/epoch_compute_intensive_domain
    [6575, 79], // happiness/2024-06-09/happiness
    [6577, 54], // ihme_gbd/2024-05-20/gbd_risk
    [6578, 54], // un/2024-06-24/sdg_regions
    [6579, 72], // unesco/2024-06-16/education_opri
    [6580, 79], // fasttrack/2024-06-17/guinea_worm
    [6581, 79], // who/2024-06-17/guinea_worm
    [6582, 62], // lis/2024-06-13/luxembourg_income_study
    [6583, 58], // energy/2024-06-20/primary_energy_consumption
    [6584, 58], // energy/2024-06-20/fossil_fuel_reserves_production_ratio
    [6585, 58], // energy/2024-06-20/fossil_fuel_production
    [6586, 58], // energy_institute/2024-06-20/statistical_review_of_world_energy
    [6587, 58], // energy/2024-06-20/global_primary_energy
    [6588, 58], // energy/2024-06-20/uk_historical_electricity
    [6589, 58], // energy/2024-06-20/electricity_mix
    [6590, 58], // energy/2024-06-20/energy_mix
    [6591, 58], // gcp/2024-06-20/global_carbon_budget
    [6593, 54], // ihme_gbd/2024-05-20/gbd_child_mortality
    [6597, 54], // ihme_gbd/2024-05-20/gbd_mental_health_burden_dalys
    [6598, 62], // wb/2024-06-26/poverty_projections
    [6599, 54], // ihme_gbd/2024-07-02/gbd_healthy_life_expectancy
    [6600, 72], // artificial_intelligence/2024-06-28/ai_incidents
    [6601, 72], // artificial_intelligence/2024-06-28/ai_investment_generative_companies
    [6602, 72], // artificial_intelligence/2024-06-28/ai_jobs
    [6603, 72], // artificial_intelligence/2024-06-28/ai_conferences
    [6604, 72], // artificial_intelligence/2024-06-28/ai_corporate_investment
    [6605, 72], // artificial_intelligence/2024-06-28/ai_private_investment
    [6606, 72], // climate/2023-12-20/surface_global_monthly_anomaly_all_countries
    [6607, 72], // climate/2023-12-20/surface_country_level_monthly_anomaly
    [6608, 72], // artificial_intelligence/2024-06-28/ai_robots
    [6609, 79], // oecd/2024-07-01/road_accidents
    [6610, 62], // igh/2024-07-05/better_data_homelessness
    [6611, 72], // unesco/2024-06-25/education_sdgs
    [6612, 72], // artificial_intelligence/2024-06-28/ai_bills
    [6613, 72], // artificial_intelligence/2024-06-28/ai_strategies
    [6614, 72], // artificial_intelligence/2024-06-28/ai_phds
    [6615, 52], // un/2024-07-11/un_wpp
    [6616, 52], // un/2024-07-11/un_wpp_full
    [6617, 52], // un/2024-07-12/un_wpp
    [6618, 52], // un/2024-07-12/un_wpp_full
    [6619, 52], // demography/2024-07-12/un_wpp_historical
    [6621, 52], // demography/2024-07-15/population
    [6622, 72], // artificial_intelligence/2024-07-10/epoch_aggregates_domain
    [6623, 72], // artificial_intelligence/2024-07-10/epoch
    [6624, 72], // artificial_intelligence/2024-07-10/epoch_aggregates_affiliation
    [6625, 54], // geography/2024-07-18/latitude
    [6626, 52], // demography/2024-07-18/population_doubling_times
    [6627, 58], // climate/2024-07-23/climate_change_impacts_annual
    [6628, 58], // climate/2024-07-23/climate_change_impacts_monthly
    [6629, 72], // artificial_intelligence/2024-07-23/papers_with_code_imagenet
    [6630, 72], // artificial_intelligence/2024-07-23/yougov_job_automation
    [6631, 72], // artificial_intelligence/2024-07-23/yougov_robots
    [6632, 79], // un/2024-07-16/migrant_stock
    [6633, 72], // artificial_intelligence/2024-07-16/cset
    [6635, 54], // papers/2024-01-05/anthromes
    [6636, 54], // forests/2024-07-10/tree_cover_loss_by_driver
    [6637, 52], // covid/latest/cases_deaths
    [6639, 54], // who/2024-07-26/mortality_database
    [6640, 72], // artificial_intelligence/2024-07-11/epoch_gpus
    [6641, 54], // who/2024-07-29/icd_codes
    [6642, 79], // un/2024-07-08/maternal_mortality
    [6643, 79], // maternal_mortality/2024-07-08/maternal_mortality
    [6644, 72], // artificial_intelligence/2024-06-28/ai_adoption
    [6645, 62], // cow/2024-07-26/national_material_capabilities
    [6646, 62], // sipri/2024-07-08/military_expenditure
    [6647, 62], // harvard/2024-07-22/global_military_spending_dataset
    [6648, 52], // covid/latest/sequence
    [6649, 54], // homicide/2024-07-30/who_mort_db
    [6650, 62], // wb/2024-07-29/income_groups
    [6651, 54], // homicide/2024-07-30/homicide_long_run_omm
    [6652, 52], // covid/latest/decoupling
    [6653, 58], // minerals/2024-07-15/minerals
    [6654, 52], // covid/latest/google_mobility
    [6655, 52], // covid/latest/oxcgrt_policy
    [6657, 79], // unicef/2024-07-30/child_migration
    [6658, 79], // un/2024-07-25/refugee_data
    [6659, 79], // idmc/2024-08-02/internal_displacement
    [6660, 72], // wb/2024-06-10/gender_statistics_country_counts
    [6661, 54], // who/2024-08-06/mortality_database_cancer
    [6662, 59], // who/2024-07-30/ghe
    [6664, 52], // covid/latest/yougov
    [6665, 54], // ihme_gbd/2024-05-20/gbd_drug_risk
    [6666, 52], // covid/latest/testing
    [6667, 52], // covid/latest/combined
    [6668, 52], // covid/latest/sweden_covid
    [6669, 59], // who/2024-08-07/monkeypox
    [6670, 54], // language/2024-07-17/ethnologue
    [6671, 52], // covid/latest/uk_covid
    [6672, 52], // covid/latest/hospital
    [6673, 52], // covid/latest/tracking_r
    [6674, 52], // covid/latest/vaccinations_global
    [6675, 72], // artificial_intelligence/2024-08-05/epoch_compute_intensive_domain
    [6676, 72], // artificial_intelligence/2024-08-05/epoch_compute_intensive
    [6677, 72], // artificial_intelligence/2024-08-05/epoch_aggregates_domain
    [6678, 72], // artificial_intelligence/2024-08-05/epoch_compute_intensive_countries
    [6679, 72], // artificial_intelligence/2024-08-05/epoch_aggregates_affiliation
    [6680, 72], // artificial_intelligence/2024-08-05/epoch
    [6681, 46], // space/2024-08-16/exoplanets
    [6682, 46], // space/2024-08-16/space_track
    [6683, 59], // who/latest/monkeypox
    [6685, 72], // tourism/2024-08-17/unwto
    [6686, 72], // oecd/2024-08-21/co2_air_transport
    [6687, 54], // biodiversity/2024-08-12/invasive_species
    [6688, 72], // climate/latest/wildfires_by_week_average
    [6689, 72], // tourism/2024-08-17/unwto_gdp
    [6690, 72], // tourism/2024-08-17/unwto_environment
    [6691, 72], // health/2024-08-23/eurostat_cancer
    [6692, 52], // covid/latest/vaccinations_age
    [6693, 52], // covid/latest/vaccinations_manufacturer
    [6694, 52], // countries/2024-08-27/gleditsch
    [6695, 52], // war/2024-08-26/ucdp
    [6696, 52], // war/2024-08-26/ucdp_prio
    [6697, 72], // ihme_gbd/2024-08-26/gbd_risk_cancer
    [6698, 58], // climate/2024-07-23/sea_ice_extent_by_decade
    [6699, 58], // climate/2024-07-23/sea_ice_extent_by_year
    [6700, 58], // climate/2024-07-23/sea_ice_anomalies_by_month
    [6701, 52], // health/2024-09-05/seattle_pathogens
    [6702, 72], // cancer/2024-08-30/gco_alcohol
    [6703, 72], // who/2024-08-06/mortality_database_cancer_most_common
    [6704, 54], // who/2024-09-09/flu_test
    [6705, 72], // artificial_intelligence/2024-09-09/epoch_compute_intensive_domain
    [6706, 72], // artificial_intelligence/2024-09-09/epoch_compute_intensive_countries
    [6707, 72], // artificial_intelligence/2024-09-09/epoch_compute_intensive
    [6708, 72], // artificial_intelligence/2024-09-09/epoch_aggregates_domain
    [6709, 72], // artificial_intelligence/2024-09-09/epoch_aggregates_affiliation
    [6710, 72], // artificial_intelligence/2024-09-09/epoch
    [6711, 72], // cancer/2024-09-06/gco_infections
    [6714, 58], // iea/2024-07-04/critical_minerals_supply_by_country
    [6715, 58], // iea/2024-07-04/critical_minerals_demand_by_scenario
    [6716, 58], // iea/2024-07-04/critical_minerals_demand_by_technology
    [6717, 52], // covid/latest/covax
    [6718, 54], // un/2024-09-11/igme
    [6719, 58], // wb/2024-09-09/food_prices_for_nutrition
    [6720, 54], // un/2024-09-16/long_run_child_mortality
    [6721, 52], // covid/latest/infections_model
    [6722, 52], // covid/latest/deaths_vax_status
    [6723, 72], // cancer/2024-09-13/diagnosis_routes_by_stage
    [6724, 72], // cancer/2024-09-13/diagnosis_routes_by_route
    [6725, 72], // cancer/2024-09-13/diagnosis_routes_survival
    [6726, 72], // ihme_gbd/2024-09-16/gbd_cancers_deaths
    [6727, 62], // oecd/2024-08-21/official_development_assistance
    [6728, 58], // animal_welfare/2024-09-13/fur_laws
    [6729, 58], // climate/2024-09-30/sea_ice_extent_by_year
    [6730, 58], // climate/2024-09-30/sea_ice_extent_by_decade
    [6731, 58], // climate/2024-09-30/sea_ice_anomalies_by_month
    [6732, 58], // climate/2024-09-30/climate_change_impacts_annual
    [6733, 58], // climate/2024-09-30/climate_change_impacts_monthly
    [6734, 59], // artificial_intelligence/2024-10-01/epoch
    [6735, 54], // un/2024-10-01/births_by_age
    [6740, 72], // artificial_intelligence/2024-10-01/epoch_compute_intensive_domain
    [6741, 72], // artificial_intelligence/2024-10-01/epoch_aggregates_domain
    [6742, 72], // artificial_intelligence/2024-10-01/epoch_aggregates_affiliation
    [6743, 72], // artificial_intelligence/2024-10-01/epoch_compute_intensive_countries
    [6744, 72], // artificial_intelligence/2024-10-01/epoch_compute_intensive
    [6745, 72], // artificial_intelligence/2024-10-01/epoch_regressions
    [6746, 52], // war/2024-10-02/ucdp_monthly
    [6747, 62], // wb/2024-10-07/world_bank_pip_2017ppp
    [6748, 62], // wb/2024-10-07/world_bank_pip_2011ppp
    [6749, 54], // antibiotics/2024-10-09/gram
    [6750, 54], // biodiversity/2024-09-30/living_planet_index_completeness
    [6751, 54], // biodiversity/2024-09-30/living_planet_index_share
    [6752, 54], // biodiversity/2024-09-30/living_planet_index
    [6753, 54], // antibiotics/2024-10-09/gram_level
    [6754, 54], // antibiotics/2024-10-09/gram_children
    [6755, 52], // covid/latest/xm_who
    [6756, 72], // cancer/2024-10-13/gco_cervical_cancer
    [6757, 72], // urbanization/2024-10-14/ghsl_degree_of_urbanisation
    [6758, 72], // cancer/2024-10-13/gco_cancer_over_time_cervical
    [6759, 72], // cancer/2024-10-13/gco_cancer_today_cervical
    [6760, 72], // itopf/2024-10-16/oil_spills
    [6761, 79], // un/2024-08-27/un_sdg
    [6762, 58], // met_office_hadley_centre/2024-10-22/near_surface_temperature
    [6765, 54], // papers/2024-10-25/ipsos
    [6766, 54], // antibiotics/2024-10-23/tracss
    [6767, 54], // antibiotics/2024-10-25/esvac_sales_corrected
    [6768, 54], // antibiotics/2024-10-25/esvac_sales
    [6769, 54], // antibiotics/2024-10-23/animuse_year
    [6770, 72], // wpf/2024-10-03/famines
    [6771, 72], // wpf/2024-10-03/total_famines_by_year_decade
    [6772, 72], // wpf/2024-10-03/famines_by_factor
    [6773, 72], // wpf/2024-10-03/famines_by_regime_gdp
    [6774, 58], // irena/2024-10-29/renewable_power_generation_costs
    [6775, 58], // energy/2024-10-30/photovoltaic_cost_and_capacity
    [6777, 72], // wpf/2024-10-03/famines_by_place
    [6778, 72], // artificial_intelligence/2024-11-03/epoch_compute_intensive_countries
    [6779, 72], // artificial_intelligence/2024-11-03/epoch_compute_intensive_domain
    [6780, 72], // artificial_intelligence/2024-11-03/epoch_aggregates_domain
    [6781, 72], // artificial_intelligence/2024-11-03/epoch
    [6782, 72], // artificial_intelligence/2024-11-03/epoch_aggregates_affiliation
    [6783, 72], // artificial_intelligence/2024-11-03/epoch_regressions
    [6784, 58], // irena/2024-11-01/renewable_capacity_statistics_by_technology
    [6785, 58], // irena/2024-11-01/renewable_capacity_statistics
    [6786, 58], // energy/2024-11-01/photovoltaic_cost_and_capacity
    [6788, 54], // homicide/2024-10-30/unodc
    [6790, 79], // un/2024-10-21/census_dates
    [6791, 52], // covid/2024-11-05/github_stats
    [6792, 62], // ophi/2024-10-28/multidimensional_poverty_index
    [6793, 52], // owid/latest/ig_countries
    [6794, 54], // antibiotics/2024-10-18/who_glass
    [6795, 54], // antibiotics/2024-10-18/who_glass_by_antibiotic
    [6796, 58], // gcp/2024-11-13/global_carbon_budget
    [6797, 52], // covid/latest/countries_reporting
    [6799, 58], // irena/2024-11-15/renewable_power_generation_costs
    [6800, 58], // energy/2024-11-15/photovoltaic_cost_and_capacity
    [6801, 58], // met_office_hadley_centre/2024-11-18/near_surface_temperature
    [6802, 58], // climate/2024-11-18/sea_ice_anomalies_by_month
    [6803, 58], // climate/2024-11-18/sea_ice_extent_by_year
    [6804, 58], // climate/2024-11-18/sea_ice_extent_by_decade
    [6805, 58], // climate/2024-11-18/climate_change_impacts_annual
    [6806, 58], // climate/2024-11-18/climate_change_impacts_monthly
    [6807, 54], // antibiotics/2024-11-15/testing_coverage
    [6808, 54], // antibiotics/2024-11-12/antimicrobial_usage
    [6809, 72], // wb/2024-11-04/edstats
    [6810, 79], // migration/2024-11-18/migration_between_regions
    [6811, 58], // gcp/2024-11-21/global_carbon_budget
    [6812, 52], // war/2024-11-22/ucdp_preview
    [6813, 52], // hmd/2024-11-19/hfd
    [6814, 58], // climate_watch/2024-11-21/emissions_by_sector
    [6815, 58], // emissions/2024-11-21/national_contributions
    [6816, 72], // climate/2024-11-19/total_precipitation_annual
    [6817, 72], // unesco/2024-11-21/enrolment_rates
    [6818, 62], // imf/2024-11-25/world_economic_outlook
    [6819, 54], // antibiotics/2024-11-20/pathogen_bloodstream
    [6820, 54], // antibiotics/2024-11-20/bloodstream_amr
    [6821, 54], // antibiotics/2024-11-24/total_syndrome
    [6822, 54], // antibiotics/2024-11-20/microbe
    [6823, 79], // migration/2024-11-20/migrant_stock_flows
    [6824, 52], // demography/2024-11-26/multiple_births
    [6825, 54], // antibiotics/2024-12-02/microbe_amr
    [6826, 54], // antibiotics/2024-12-02/microbe_neonatal_amr
    [6827, 54], // antibiotics/2024-12-02/total_pathogen_bloodstream
    [6828, 54], // antibiotics/2024-12-02/total_pathogen_bloodstream_amr
    [6829, 52], // hmd/2024-11-27/hmd
    [6830, 52], // hmd/2024-12-01/hmd
    [6831, 52], // demography/2024-12-02/survivor_percentiles
    [6832, 58], // minerals/2024-07-15/global_mine_production_by_mineral
    [6833, 52], // demography/2024-12-03/broken_limits_le
    [6834, 52], // demography/2024-12-03/life_tables
    [6835, 52], // demography/2024-12-03/life_expectancy
    [6836, 52], // demography/2024-12-03/phi_gender_le
    [6837, 52], // demography/2024-12-03/gini_le
    [6838, 52], // demography/2024-12-03/fertility_rate
    [6839, 52], // demography/2024-12-03/birth_rate
    [6840, 58], // iea/2024-11-20/fossil_fuel_subsidies
    [6841, 58], // energy/2024-11-20/energy_prices
    [6842, 52], // hmd/2024-12-03/hmd_country
    [6843, 54], // antibiotics/2024-12-03/glass_enrolment
    [6844, 79], // migration/2024-11-19/migration_distance
    [6845, 54], // antibiotics/2024-12-04/microbe_total_pathogens
    [6846, 54], // antibiotics/2024-12-04/microbe_total_pathogens_amr
    [6847, 62], // wb/2024-12-03/poverty_projections
    [6848, 54], // antibiotics/2024-12-05/microbe_neonatal_total_amr
    [6849, 54], // antibiotics/2024-12-05/microbe_total_deaths_by_syndrome_amr
    [6850, 72], // artificial_intelligence/2024-12-05/epoch_aggregates_domain
    [6851, 72], // artificial_intelligence/2024-12-05/epoch_compute_intensive_countries
    [6852, 72], // artificial_intelligence/2024-12-05/epoch_aggregates_affiliation
    [6853, 72], // artificial_intelligence/2024-12-05/epoch
    [6854, 72], // artificial_intelligence/2024-12-05/epoch_compute_intensive_domain
    [6855, 72], // artificial_intelligence/2024-12-05/epoch_regressions
    [6856, 72], // urbanization/2024-12-02/ghsl_urban_centers
    [6857, 52], // demography/2024-12-06/wittgenstein_human_capital
    [6858, 52], // demography/2024-12-05/paternal_ages
    [6859, 52], // education/2024-12-11/people_with_education
    [6860, 62], // harvard/2024-11-26/global_military_spending_dataset
    [6861, 54], // who/2024-12-10/vaccination_coverage
    [6862, 54], // malnutrition/2024-12-16/malnutrition
    [6863, 52], // demography/2024-12-18/mean_age_childbearing
    [6864, 79], // wb/2024-12-17/bilateral_remittance
    [6865, 52], // demography/2024-12-17/efr_malani_jacob
    [6866, 58], // animal_welfare/2024-12-17/fur_laws
    [6868, 54], // biodiversity/2024-12-23/iucn_number_each_status
    [6869, 52], // technology/2024-12-23/internet
    [6870, 52], // health/2024-12-29/isaps_plastic_surgery
    [6871, 72], // oecd/2024-12-30/co2_air_transport
    [6872, 72], // oecd/2024-12-30/family_database
    [6873, 52], // health/2024-12-31/height
    [6874, 72], // climate/2025-01-07/total_precipitation_annual
    [6875, 72], // climate/2025-01-07/surface_temperature
    [6876, 72], // climate/2025-01-07/surface_global_monthly_anomaly_all_countries
    [6877, 72], // climate/2025-01-07/surface_global_monthly_anomaly
    [6878, 72], // climate/2025-01-07/surface_temperature_annual_average
    [6879, 72], // climate/2025-01-07/surface_country_level_monthly_anomaly
    [6880, 72], // climate/2025-01-07/surface_temperature_monthly
    [6881, 72], // climate/2025-01-07/surface_temperature_anomalies
    [6882, 72], // artificial_intelligence/2025-01-08/epoch_aggregates_domain
    [6883, 72], // artificial_intelligence/2025-01-08/epoch_aggregates_affiliation
    [6884, 72], // artificial_intelligence/2025-01-08/epoch_compute_intensive_countries
    [6885, 72], // artificial_intelligence/2025-01-08/epoch
    [6886, 72], // artificial_intelligence/2025-01-08/epoch_compute_intensive_domain
    [6887, 72], // artificial_intelligence/2025-01-08/epoch_regressions
    [6888, 54], // who/2025-01-09/vaccination_schedules
    [6889, 54], // who/2025-01-13/polio_vaccine_schedule
    [6890, 72], // ons/2025-01-12/divorces_by_year
    [6891, 72], // ons/2025-01-12/divorces
    [6892, 72], // un/2025-01-14/married_women
    [6893, 72], // oecd/2025-01-11/mean_age_at_marriage
    [6894, 62], // wb/2025-01-15/poverty_projections
    [6895, 52], // demography/2025-01-20/deaths
    [6896, 58], // met_office_hadley_centre/2025-01-21/near_surface_temperature
    [6897, 58], // climate/2025-01-21/sea_ice_anomalies_by_month
    [6898, 58], // climate/2025-01-21/sea_ice_extent_by_decade
    [6899, 58], // climate/2025-01-21/sea_ice_extent_by_year
    [6900, 58], // climate/2025-01-21/climate_change_impacts_annual
    [6901, 58], // climate/2025-01-21/climate_change_impacts_monthly
    [6902, 54], // who/2025-01-17/mortality_database_vaccine_preventable
    [6903, 58], // benchmark_mineral_intelligence/2024-11-29/battery_cell_prices
    [6904, 54], // who/2025-01-17/vaccine_stock_out
    [6905, 58], // animal_welfare/2024-12-12/number_of_wild_fish_killed_for_food
    [6906, 58], // animal_welfare/2024-12-12/number_of_farmed_fish
    [6907, 58], // animal_welfare/2025-01-23/number_of_farmed_crustaceans
    [6908, 72], // ons/2025-01-21/marriages
    [6910, 72], // un/2024-12-31/households
    [6912, 59], // worldbank_wdi/2025-01-24/wdi
    [6913, 54], // biodiversity/2025-01-29/cherry_blossom
    [6914, 72], // wpf/2025-01-17/famines
    [6915, 72], // wpf/2025-01-17/famines_by_trigger
    [6916, 72], // wpf/2025-01-17/total_famines_by_year_decade
    [6917, 72], // wpf/2025-01-17/famines_by_place
    [6918, 72], // wpf/2025-01-17/famines_by_regime_gdp_population
    [6928, 72], // artificial_intelligence/2025-02-04/epoch_aggregates_domain
    [6929, 72], // artificial_intelligence/2025-02-04/epoch_aggregates_affiliation
    [6930, 72], // artificial_intelligence/2025-02-04/epoch_compute_intensive_countries
    [6931, 72], // artificial_intelligence/2025-02-04/epoch
    [6932, 72], // artificial_intelligence/2025-02-04/epoch_compute_intensive_domain
    [6933, 72], // artificial_intelligence/2025-02-04/epoch_regressions
    [6934, 62], // lis/2025-01-24/luxembourg_income_study
    [6935, 62], // poverty_inequality/2025-01-22/inequality_comparison
    [6938, 58], // energy/2025-02-03/energy_prices
    [6939, 54], // who/2025-01-28/vaccine_safety
    [6940, 54], // gavi/2025-02-11/eligibility
    [6941, 54], // health/2025-02-13/vaccine_confidence
    [6942, 72], // climate/2025-02-12/sst
    [6943, 72], // climate/2025-02-12/sst_by_month
    [6944, 72], // artificial_intelligence/2025-02-17/papers_with_code_coding
    [6945, 72], // artificial_intelligence/2025-02-17/papers_with_code_imagenet
    [6946, 72], // artificial_intelligence/2025-02-17/papers_with_code_math
    [6947, 72], // artificial_intelligence/2025-02-17/papers_with_code_language
    [6948, 72], // artificial_intelligence/2025-02-17/yougov_job_automation
    [6949, 72], // artificial_intelligence/2025-02-17/yougov_robots
    [6950, 62], // oecd/2025-02-19/official_development_assistance
    [6951, 72], // cancer/2025-02-17/gco_cancer_survival
    [6952, 54], // health/latest/measles_long_run
    [6954, 54], // health/2025-02-20/measles_deaths_long_run
    [6955, 52], // war/latest/ucdp_preview
    [6956, 52], // health/2025-01-22/unaids
    [6957, 54], // health/2025-02-25/diphtheria_cases
    [6958, 58], // emissions/2025-02-12/ceds_air_pollutants
    [6959, 62], // oecd/2025-02-25/health_expenditure
    [6960, 54], // health/2025-01-22/measles_state_level
    [6961, 54], // health/2025-02-27/tetanus_cases_state_level
    [6962, 54], // health/2025-02-26/polio_cases_state_level
    [6963, 54], // health/2025-02-27/pertussis_cases_state_level
    [6964, 54], // health/2025-02-27/typhoid_fever_cases_state_level
    [6965, 54], // health/2025-02-27/diphtheria_cases_state_level
    [6966, 62], // oecd/2025-02-25/social_expenditure
    [6967, 58], // lazard/2025-02-25/levelized_cost_of_energy
    [6969, 54], // health/2025-03-04/diphtheria_deaths
    [6970, 58], // space/2025-03-04/near_earth_asteroids
    [6971, 58], // survey/2025-03-04/dietary_choices_uk
    [6972, 54], // cdc/2025-03-04/pertussis_cases
    [6973, 62], // health_expenditure/2025-03-04/health_expenditure_omm
    [6974, 52], // democracy/2025-03-05/eiu
    [6975, 54], // health/2025-03-06/pertussis_deaths
    [6977, 58], // space/2025-03-04/exoplanets
    [6978, 58], // space/2025-03-04/gravitational_wave_events
    [6979, 58], // space/2025-03-04/object_launches
    [6980, 58], // space/2025-03-04/cost_of_space_launches
    [6981, 58], // space/2025-03-04/nasa_budget
    [6982, 58], // space/2025-03-04/international_astronaut_database
    [6983, 58], // space/2025-03-04/non_debris_objects_by_orbit
    [6984, 58], // space/2025-03-04/lower_earth_objects_by_type
    [6992, 62], // social_expenditure/2025-03-07/social_expenditure_omm
    [6993, 72], // oecd/2025-03-11/co2_air_transport
    [6994, 54], // health/2025-03-12/polio_cases
    [6995, 54], // health/2025-03-14/polio_deaths
    [6996, 72], // artificial_intelligence/2025-03-12/epoch_compute_intensive_countries
    [6997, 72], // artificial_intelligence/2025-03-12/epoch_aggregates_domain
    [6998, 72], // artificial_intelligence/2025-03-12/epoch_compute_intensive_domain
    [6999, 72], // artificial_intelligence/2025-03-12/epoch
    [7000, 72], // artificial_intelligence/2025-03-12/epoch_aggregates_affiliation
    [7001, 72], // artificial_intelligence/2025-03-12/epoch_regressions
    [7002, 58], // climate/2025-03-17/sea_ice_anomalies_by_month
    [7003, 58], // climate/2025-03-17/sea_ice_extent_by_year
    [7004, 58], // climate/2025-03-17/sea_ice_extent_by_decade
    [7005, 58], // climate/2025-03-17/climate_change_impacts_annual
    [7006, 58], // climate/2025-03-17/climate_change_impacts_monthly
    [7007, 79], // atus/2025-01-06/atus_who
    [7009, 79], // un/2025-03-12/migrant_stock
    [7010, 52], // democracy/2025-03-17/vdem
    [7011, 54], // cdc/2025-03-17/mumps_deaths
    [7012, 54], // cdc/2025-03-17/mumps_cases
    [7013, 54], // cdc/2025-03-19/rubella_cases
    [7014, 62], // wid/2025-03-14/world_inequality_database
    [7015, 52], // fasttrack/latest/test
    [7016, 54], // who/2025-03-19/flu_yamagata
    [7018, 58], // faostat/2025-03-17/faostat_ic
    [7019, 58], // faostat/2025-03-17/faostat_rfn
    [7020, 58], // faostat/2025-03-17/faostat_lc
    [7021, 58], // faostat/2025-03-17/faostat_rp
    [7022, 58], // faostat/2025-03-17/faostat_fs
    [7023, 58], // faostat/2025-03-17/faostat_rl
    [7024, 58], // faostat/2025-03-17/faostat_sdgb
    [7025, 58], // faostat/2025-03-17/faostat_qv
    [7026, 58], // faostat/2025-03-17/faostat_qcl
    [7027, 58], // faostat/2025-03-17/faostat_fbsc
    [7028, 58], // faostat/2025-03-17/additional_variables
    [7032, 79], // un/2025-03-18/migration_stock_flows
    [7034, 58], // usda_ers/2025-03-26/food_expenditure_in_us
    [7035, 58], // usda_ers/2025-03-26/food_expenditure
    [7036, 58], // agriculture/2025-03-26/daily_calories_per_person
    [7037, 58], // animal_welfare/2025-03-26/animals_used_for_food
    [7038, 58], // agriculture/2025-03-26/long_term_crop_yields
    [7039, 58], // agriculture/2025-03-26/attainable_yields
    [7042, 58], // faostat/2025-03-17/faostat_cisp
    [7043, 62], // oecd/2025-03-26/government_at_a_glance
    [7044, 72], // ihme_gbd/2025-03-31/gbd_child_mortality_leading_causes
    [7045, 62], // cedlas/2025-04-01/sedlac
    [7046, 54], // who/2025-01-09/vaccination_introductions
    [7047, 59], // who/latest/flu
    [7048, 79], // happiness/2025-03-28/happiness
    [7049, 62], // imf/2025-04-02/public_finances_modern_history
    [7050, 58], // animal_welfare/2025-03-26/land_animals_killed_for_food
    [7051, 54], // biodiversity/2025-04-07/cherry_blossom
    [7053, 62], // lgbt_rights/2025-04-07/equaldex
    [7054, 79], // who/2025-04-07/gho_smoking
    [7055, 79], // happiness/2025-04-01/happiness_by_age
    [7056, 72], // artificial_intelligence/2025-04-08/ai_index
    [7057, 52], // nasa/2025-04-14/ozone_hole_area
    [7058, 59], // biodiversity/2021-01-01/habitat_loss
    [7059, 62], // oecd/2025-04-16/income_distribution_database
    [7060, 72], // bls/2025-04-12/us_consumer_prices
    [7061, 52], // war/2025-04-18/peace_diehl
    [7062, 52], // health/2025-04-18/deaths_karlinsky
    [7063, 54], // health/2025-04-22/rinderpest
    [7064, 72], // artificial_intelligence/2025-04-18/cset
    [7065, 62], // imf/2025-04-25/world_economic_outlook
    [7066, 54], // un/2025-04-25/long_run_child_mortality
    [7067, 54], // un/2025-03-25/igme
    [7068, 62], // sipri/2025-04-28/military_expenditure
    [7069, 62], // harvard/2025-04-28/global_military_spending_dataset
    [7070, 72], // itopf/2025-05-05/oil_spills
    [7071, 52], // democracy/2025-05-05/ert
    [7072, 72], // aviation/2025-04-01/air_traffic
    [7075, 72], // unesco/2025-05-01/education_opri
    [7076, 72], // unesco/2025-05-01/education_sdgs
    [7077, 54], // papers/2025-05-14/davenport_2021
    [7078, 72], // unodc/2025-05-12/corruption
    [7079, 72], // unodc/2025-05-12/justice
    [7080, 59], // emissions/2022-08-30/ipcc_scenarios
    [7081, 72], // corruption/2025-05-12/corruption_barometer
    [7082, 72], // wb/2025-05-12/enterprise_surveys
    [7083, 52], // un/2025-05-07/undp_hdr
    [7087, 58], // energy/2025-05-12/uk_historical_electricity
    [7088, 58], // energy/2025-05-12/electricity_mix
    [7089, 72], // corruption/2025-05-13/perception_index
    [7090, 54], // cdc/2025-05-19/tuberculosis
    [7091, 58], // war/2025-05-15/nuclear_weapons_tests
    [7092, 58], // war/2025-05-15/nuclear_weapons_inventories
    [7093, 58], // war/2025-05-15/status_of_world_nuclear_forces
    [7094, 58], // un/2025-05-15/un_members
    [7095, 58], // war/2025-05-15/strategic_nuclear_forces
    [7096, 58], // war/2025-05-15/nuclear_weapons_proliferation
    [7097, 58], // war/2025-05-15/nuclear_weapons_treaties_country_counts
    [7098, 58], // war/2025-05-15/nuclear_weapons_treaties
    [7099, 58], // climate/2025-05-22/sea_ice_anomalies_by_month
    [7100, 58], // climate/2025-05-22/sea_ice_extent_by_decade
    [7101, 58], // climate/2025-05-22/sea_ice_extent_by_year
    [7102, 58], // climate/2025-05-22/climate_change_impacts_annual
    [7103, 58], // climate/2025-05-22/climate_change_impacts_monthly
    [7104, 72], // wb/2025-05-21/findex
    [7105, 79], // gfs/2024-11-11/gfs_wave_one
    [7106, 54], // unodc/2025-05-28/homicide
    [7107, 62], // wb/2025-04-14/world_bank_pip
    [7108, 54], // forests/2025-05-09/forest_share
    [7109, 52], // democracy/2025-05-29/lexical_index
    [7110, 58], // rff/2025-06-02/emissions_weighted_carbon_price
    [7111, 58], // rff/2025-06-02/world_carbon_pricing
    [7112, 52], // democracy/2025-06-02/fh
    [7113, 59], // who/2025-05-19/gho
    [7114, 54], // tuberculosis/2025-06-06/burden_estimates
    [7115, 72], // education/2025-06-09/literacy_1451_1800
    [7116, 72], // education/2025-06-10/literacy_1900_1950
    [7117, 72], // education/2025-06-10/literacy_1950
    [7118, 54], // vcp/2025-06-04/vaccine_confidence
    [7119, 52], // war/2025-06-16/ucdp_prio
    [7120, 52], // war/2025-06-13/ucdp
    [7121, 54], // tuberculosis/2025-06-16/expenditure
    [7122, 54], // tuberculosis/2025-06-16/drug_resistance_surveillance
    [7123, 54], // tuberculosis/2025-06-16/budget
    [7124, 54], // tuberculosis/2025-06-16/outcomes
    [7125, 54], // tuberculosis/2025-06-16/laboratories
    [7126, 54], // tuberculosis/2025-06-16/burden_disaggregated
    [7127, 72], // literacy/2025-06-11/historic_literacy_omm
    [7128, 62], // wb/2025-06-18/poverty_projections
    [7134, 58], // irena/2025-06-20/renewable_energy_patents
    [7135, 79], // oecd/2025-06-20/housing_prices
    [7136, 52], // democracy/2025-06-26/lexical_index
    [7137, 79], // housing/2025-06-25/knoll_prices
    [7138, 62], // pew/2025-06-27/same_sex_marriage
    [7139, 62], // ivs/2025-06-27/integrated_values_surveys
    [7140, 62], // wb/2025-07-01/income_groups
    [7141, 62], // wb/2025-07-02/poverty_projections
    [7142, 62], // lgbt_rights/2025-07-09/criminalization_mignot
    [7143, 79], // oecd/2025-07-03/affordable_housing
    [7144, 62], // oecd/2025-07-10/health_expenditure
    [7145, 62], // health_expenditure/2025-07-10/health_expenditure_omm
    [7146, 62], // oecd/2025-06-30/government_at_a_glance
    [7147, 79], // media_cloud/2025-05-19/media_deaths
    [7148, 54], // who/2025-07-15/vaccination_coverage
    [7149, 54], // who/2025-07-15/vaccination_introductions
    [7151, 58], // energy/2025-06-27/fossil_fuel_reserves_production_ratio
    [7152, 58], // energy_institute/2025-06-27/statistical_review_of_world_energy
    [7153, 58], // energy/2025-06-27/global_primary_energy
    [7154, 58], // energy/2025-06-27/fossil_fuel_production
    [7155, 58], // energy/2025-06-27/primary_energy_consumption
    [7156, 58], // energy/2025-06-27/energy_mix
    [7157, 58], // energy/2025-06-27/electricity_mix
    [7158, 58], // energy/2025-06-27/uk_historical_electricity
    [7160, 58], // climate/2025-07-18/sea_ice_anomalies_by_month
    [7161, 58], // climate/2025-07-18/sea_ice_extent_by_decade
    [7162, 58], // climate/2025-07-18/sea_ice_extent_by_year
    [7163, 58], // climate/2025-07-18/climate_change_impacts_annual
    [7164, 58], // climate/2025-07-18/climate_change_impacts_monthly
    [7165, 58], // irena/2025-07-18/renewable_capacity_by_technology
    [7166, 58], // irena/2025-07-18/renewable_capacity
    [7167, 62], // wb/2025-06-11/harmonized_national_poverty_lines
    [7168, 62], // wb/2025-06-05/world_bank_pip
    [7169, 58], // happiness/2025-07-22/life_in_five_years_and_life_today
    [7170, 62], // lis/2025-07-23/luxembourg_income_study
    [7171, 79], // health/2025-07-16/drug_approvals
    [7173, 58], // agriculture/2025-07-30/long_term_food_and_agriculture_trends
    [7174, 62], // ggdc/2025-07-31/penn_world_table
    [7175, 54], // who/2025-04-17/mortality_database
    [7176, 79], // housing/2025-07-11/korevaar
    [7177, 54], // who/2025-08-06/icd_codes
    [7178, 54], // who/2025-08-05/mortality_database_cancer
    [7179, 54], // homicide/2025-08-06/who_mort_db
    [7180, 54], // who/2025-08-06/self_inflicted_injuries
    [7181, 54], // who/2025-08-06/mortality_database_vaccine_preventable
    [7182, 72], // cancer/2025-08-08/gco_cancer_over_time_cervical
    [7183, 58], // agriculture/2025-08-06/decoupling_food_production_and_land_use
    [7184, 62], // wb/2025-08-07/world_bank_pip
    [7185, 62], // working_hours/2025-08-05/huberman_minns
    [7186, 62], // working_hours/2025-08-05/working_hours_omm
    [7187, 54], // who/2025-08-01/guinea_worm
    [7190, 79], // health/2025-07-28/clinical_trials
    [7191, 54], // neglected_tropical_diseases/2025-08-20/schistosomiasis
    [7192, 54], // neglected_tropical_diseases/2025-08-20/lymphatic_filariasis
    [7193, 54], // neglected_tropical_diseases/2025-08-20/funding
    [7194, 72], // education/2025-08-20/harmonized_scores
    [7195, 79], // un/2025-07-03/refugee_data
    [7196, 54], // forests/2025-08-26/tree_cover_loss_by_driver
    [7197, 58], // irena/2025-08-22/renewable_power_generation_costs
    [7198, 58], // energy/2025-08-22/photovoltaic_cost_and_capacity
    [7199, 54], // language/2025-09-03/ethnologue
    [7200, 54], // un/2025-08-29/maternal_mortality
    [7201, 54], // maternal_mortality/2025-09-02/maternal_mortality
    [7202, 72], // artificial_intelligence/2025-08-25/robotaxis
    [7203, 54], // iucn/2025-09-05/threatened_and_evaluated_species
    [7205, 54], // iucn/2025-09-08/endemic_vertebrates
    [7206, 72], // imf/2025-07-08/trade
    [7207, 54], // iucn/2025-09-09/endemic_invertebrates
    [7208, 54], // iucn/2025-09-09/iucn_number_each_status
    [7209, 72], // wb/2025-09-08/gender_statistics
    [7210, 72], // wb/2025-09-08/gender_statistics_country_counts
    [7211, 59], // worldbank_wdi/2025-09-08/wdi
    [7212, 58], // survey/2025-09-12/acceptability_of_uk_farming_practices
    [7213, 62], // un/2025-08-12/ilostat
    [7214, 58], // lazard/2025-09-17/levelized_cost_of_energy
    [7216, 58], // energy/2025-09-18/historical_energy_costs
    [7217, 58], // climate_watch/2025-09-19/emissions_by_sector
    [7218, 72], // trade/2025-09-22/wto_trade_growth
    [7219, 59], // climate/2025-09-22/sea_ice_extent_by_decade
    [7220, 59], // climate/2025-09-22/sea_ice_extent_by_year
    [7221, 59], // climate/2025-09-22/sea_ice_anomalies_by_month
    [7222, 59], // climate/2025-09-22/climate_change_impacts_annual
    [7223, 59], // climate/2025-09-22/climate_change_impacts_monthly
    [7224, 59], // papers/2017-04-24/historical_employment_and_output_by_sector__owid__2017
    [7225, 72], // un/2025-09-25/plastic_waste_2023_2024
    [7226, 72], // oecd/2025-10-07/family_database
    [7228, 72], // ons/2025-10-07/divorces_by_year
    [7229, 72], // ons/2025-10-07/divorces
    [7230, 72], // ons/2025-10-07/marriages
    [7231, 62], // ggdc/2025-10-09/penn_world_table
    [7232, 58], // emissions/2025-09-24/emissions_by_custom_sector
    [7233, 58], // wb/2025-08-04/food_prices_for_nutrition
    [7234, 72], // artificial_intelligence/2025-10-10/epoch_gpus
    [7235, 62], // wb/2025-10-09/world_bank_pip
    [7236, 58], // agriculture/2025-10-16/corn_yields
    [7237, 58], // agriculture/2025-10-15/crop_yields_in_southern_africa
    [7238, 52], // hmd/2025-10-22/hmd
    [7239, 52], // demography/2025-10-22/birth_rate
    [7240, 52], // hmd/2025-10-22/hmd_country
    [7241, 52], // demography/2025-10-22/deaths
    [7242, 52], // demography/2025-10-22/efr_malani_jacob
    [7243, 52], // demography/2025-10-22/survivor_percentiles
    [7244, 52], // demography/2025-10-22/broken_limits_le
    [7245, 52], // demography/2025-10-22/life_tables
    [7246, 52], // demography/2025-10-22/life_expectancy
    [7247, 52], // demography/2025-10-22/phi_gender_le
    [7248, 52], // demography/2025-10-22/gini_le
    [7249, 52], // demography/2025-10-22/mean_age_childbearing
    [7250, 52], // hmd/2025-10-22/hfd
    [7251, 52], // demography/2025-10-22/fertility_rate
    [7252, 72], // artificial_intelligence/2025-10-22/cset
    [7253, 72], // cardiovascular_diseases/2025-10-21/esc
    [7254, 72], // artificial_intelligence/2025-10-22/epoch_compute_cost
    [7255, 79], // biotech/2025-09-09/epoch_database_growth
    [7256, 52], // news/2025-10-29/guardian_mentions
    [7257, 58], // noaa_ncei/2025-10-30/natural_hazards
    [7258, 58], // emdat/2025-10-29/natural_disasters_global_by_type
    [7259, 58], // emdat/2025-10-29/natural_disasters_global_by_deaths
    [7260, 58], // emdat/2025-10-29/natural_disasters_impact
    [7261, 58], // emdat/2025-10-29/natural_disasters
    [7262, 79], // research_development/2025-10-27/patents
    [7263, 52], // pew/2025-10-31/religious_composition
    [7264, 62], // wb/2025-11-10/poverty_projections
    [7265, 62], // poverty_inequality/2025-10-23/historical_poverty
    [7266, 58], // gcp/2025-11-13/global_carbon_budget
    [7267, 72], // artificial_intelligence/2025-11-11/nvidia_revenue
    [7268, 58], // climate/2025-11-17/sea_ice_extent_by_year
    [7269, 58], // climate/2025-11-17/sea_ice_anomalies_by_month
    [7270, 58], // climate/2025-11-17/sea_ice_extent_by_decade
    [7271, 58], // climate/2025-11-17/climate_change_impacts_annual
    [7272, 58], // climate/2025-11-17/climate_change_impacts_monthly
    [7273, 62], // imf/2025-11-06/world_economic_outlook
    [7274, 72], // us_census_bureau/2025-11-17/datacenter_construction
    [7276, 72], // artificial_intelligence/2025-11-10/ireland_metered_consumption
    [7277, 58], // energy/2025-11-19/historical_battery_costs
    [7278, 59], // un/2025-10-29/un_sdg
    [7279, 54], // ihme_gbd/2025-11-18/gbd_child_treemap
    [7280, 54], // ihme_gbd/2025-10-13/gbd_treemap
    [7282, 54], // who/2025-12-01/hpv_vaccination_coverage
    [7283, 58], // benchmark_mineral_intelligence/2025-12-02/battery_cell_prices
    [7284, 58], // emissions/2025-12-04/national_contributions
    [7285, 72], // artificial_intelligence/2025-12-09/robotaxis
    [7286, 54], // fao/2025-12-05/fra
    [7288, 62], // oecd/2025-12-11/social_expenditure
    [7289, 62], // oecd/2025-12-11/health_expenditure
    [7290, 72], // urbanization/2025-12-10/ghsl_countries
    [7291, 72], // urbanization/2025-12-10/ghsl_urban_centers
    [7293, 54], // fbi/2025-11-21/summary_reporting_system_estimates
    [7294, 54], // ons/2025-11-26/crime_survey
    [7295, 52], // health/2025-12-15/unaids
    [7296, 58], // minerals/2025-12-15/global_mine_production_by_mineral
    [7297, 58], // minerals/2025-12-15/minerals
    [7298, 62], // lis/2025-12-12/luxembourg_income_study
    [7299, 72], // tsmc/2025-11-10/operating_data
    [7300, 72], // tsmc/2025-11-10/monthly_revenue
    [7301, 62], // ophi/2025-12-23/multidimensional_poverty_index
    [7302, 62], // oecd/2025-12-23/official_development_assistance
    [7303, 54], // forests/2025-12-29/forest_share
    [7304, 54], // iucn/2026-01-05/iucn_number_each_status
    [7305, 54], // iucn/2026-01-05/threatened_and_evaluated_species
    [7306, 54], // iucn/2026-01-05/endemic_invertebrates
    [7307, 54], // iucn/2026-01-05/endemic_vertebrates
    [7308, 72], // artificial_intelligence/2025-11-07/energy_ai
    [7309, 62], // core_econ/2026-01-07/growth_rate_gdp_productivity
    [7310, 58], // emissions/2025-11-26/emission_factors
    [7311, 58], // space/2026-01-08/gravitational_wave_events
    [7312, 58], // space/2026-01-08/exoplanets
    [7313, 58], // space/2026-01-08/near_earth_asteroids
    [7314, 58], // space/2026-01-08/object_launches
    [7315, 58], // space/2026-01-08/lower_earth_objects_by_type
    [7316, 58], // space/2026-01-08/non_debris_objects_by_orbit
    [7317, 58], // energy/2026-01-09/electricity_mix
    [7318, 58], // energy/2026-01-09/uk_historical_electricity
    [7319, 79], // wash/2025-12-08/household
    [7320, 58], // survey/2026-01-13/acceptability_of_us_farming_practices
    [7321, 58], // climate/2026-01-14/sea_ice_extent_by_year
    [7322, 58], // climate/2026-01-14/sea_ice_anomalies_by_month
    [7323, 58], // climate/2026-01-14/sea_ice_extent_by_decade
    [7324, 58], // climate/2026-01-14/climate_change_impacts_monthly
    [7325, 58], // climate/2026-01-14/climate_change_impacts_annual
    [7326, 79], // unicef/2026-01-07/child_migration
    [7327, 72], // climate/2026-01-16/total_precipitation_annual
    [7328, 72], // ifr/2026-01-14/robot_density
    [7330, 62], // wid/2026-01-12/world_inequality_database
    [7331, 72], // plastic_waste/2026-01-14/cottom_plastic_waste
    [7332, 72], // papers/2026-01-20/anshassi_waste_management
    [7333, 52], // health/2026-01-19/unaids
    [7334, 58], // energy/2026-01-26/electricity_mix
    [7335, 58], // energy/2026-01-26/uk_historical_electricity
    [7336, 62], // wb/2026-01-22/world_bank_pip
    [7337, 72], // papers/2026-01-27/meijer_2021
    [7338, 62], // light/2026-01-21/energy_innovation_long_run
    [7339, 62], // light/2025-12-29/energy_innovation_long_run
    [7340, 62], // core_econ/2026-01-30/unemployment_rate_benefits
    [7341, 58], // survey/2026-02-02/dietary_choices_uk
    [7342, 72], // artificial_intelligence/2026-01-30/frontiermath
    [7343, 72], // technology/2026-02-01/top500_supercomputers
    [7344, 59], // worldbank_wdi/2026-01-29/wdi
    [7345, 52], // demography/2026-02-04/census_us_idb
    [7346, 72], // tourism/2026-01-21/unwto
    [7347, 54], // tuberculosis/2026-02-05/budget
    [7348, 54], // tuberculosis/2026-02-05/burden_estimates
    [7349, 54], // tuberculosis/2026-02-05/expenditure
    [7350, 54], // tuberculosis/2026-02-05/drug_resistance_surveillance
    [7351, 54], // tuberculosis/2026-02-05/outcomes
    [7352, 54], // tuberculosis/2026-02-05/laboratories
    [7353, 54], // tuberculosis/2026-02-05/burden_disaggregated
    [7354, 52], // demography/2026-02-05/ihme_2020
    [7355, 72], // artificial_intelligence/2026-02-05/stackoverflow_ai_usage
    [7356, 54], // crime/2026-01-21/prison_rates
    [7357, 58], // climate_watch/2026-02-10/emissions_by_sector
    [7358, 62], // un/2026-02-03/ilostat
    [7359, 54], // ihme_gbd/2026-02-07/gbd_cause_dalys
    [7360, 54], // ihme_gbd/2026-02-11/gbd_child_mortality_leading_causes
    [7361, 54], // ihme_gbd/2026-02-11/gbd_cancers_deaths
    [7362, 54], // ihme_gbd/2026-02-07/gbd_cause_deaths
    [7363, 54], // ihme_gbd/2026-02-11/leading_causes_deaths
    [7364, 52], // demography/2026-02-11/wittgenstein_human_capital
    [7365, 58], // energy/2026-02-06/global_historical_electricity_scaling
    [7366, 54], // ihme_gbd/2026-02-07/gbd_mental_health
    [7367, 54], // ihme_gbd/2026-02-07/gbd_risk_deaths
    [7368, 54], // ihme_gbd/2026-02-07/gbd_incidence
    [7369, 54], // ihme_gbd/2026-02-07/gbd_prevalence
    [7370, 54], // ihme_gbd/2026-02-07/gbd_risk_dalys
    [7371, 54], // ihme_gbd/2026-02-07/gbd_risk_cancer
    [7372, 54], // ihme_gbd/2026-02-07/gbd_child_mortality
    [7373, 54], // ihme_gbd/2026-02-07/impairments
    [7374, 54], // ihme_gbd/2026-02-07/gbd_mental_health_burden_dalys
    [7375, 54], // ihme_gbd/2026-02-07/gbd_healthy_life_expectancy
    [7376, 62], // pew/2026-02-16/trust_us_government
    [7377, 62], // oecd/2026-02-17/trust_in_government
    [7379, 62], // labor/2026-02-17/female_labor_force_participation_omm
    [7380, 72], // un/2026-02-17/wup_national_definitions
    [7381, 58], // space/2026-02-25/object_launches
    [7382, 58], // faostat/2026-02-25/faostat_cisp
    [7383, 58], // faostat/2026-02-25/faostat_rp
    [7384, 58], // faostat/2026-02-25/faostat_lc
    [7385, 58], // faostat/2026-02-25/faostat_rl
    [7386, 58], // faostat/2026-02-25/faostat_fs
    [7387, 58], // faostat/2026-02-25/faostat_rfn
    [7388, 58], // faostat/2026-02-25/faostat_sdgb
    [7389, 58], // faostat/2026-02-25/faostat_qv
    [7390, 58], // faostat/2026-02-25/faostat_qi
    [7391, 58], // faostat/2026-02-25/faostat_qcl
    [7392, 58], // faostat/2026-02-25/faostat_fbsc
    [7393, 58], // faostat/2026-02-25/additional_variables
    [7394, 58], // survey/2026-02-02/dietary_choices
    [7395, 58], // survey/2026-02-02/dietary_choices_uk_by_age
    [7396, 59], // worldbank_wdi/2026-02-27/wdi
    [7397, 52], // climate/2026-03-02/nasa_ozone_hole
    [7398, 58], // survey/2026-03-02/animals_food_and_technology
    [7399, 58], // animal_welfare/2026-03-03/land_animals_killed_for_food
    [7400, 58], // agriculture/2026-03-02/long_term_food_and_agriculture_trends
    [7401, 58], // animal_welfare/2026-03-03/animals_used_for_food
    [7402, 58], // agriculture/2026-03-02/corn_yields
    [7403, 58], // usda_ers/2026-03-02/food_expenditure_in_us
    [7404, 58], // agriculture/2026-03-02/daily_calories_per_person
    [7405, 58], // agriculture/2026-03-02/long_term_crop_yields
    [7406, 58], // agriculture/2026-03-02/attainable_yields
    [7407, 59], // plastic_pollution/2021-04-30/plastic_ocean_pollution__meijer_et_al__2021
    [7408, 59], // food/2019-10-08/environmental_impacts_of_food__poore__and__nemecek__2018
    [7409, 59], // labor/2024-01-03/shares_and_numbers_employed_by_sector__world_bank_and_historical_sources
    [7410, 59], // health/2019-05-14/human_height__ncd_risc__2017
    [7411, 59], // agriculture/2017/share_of_landowners_who_are_female__fao__2017
    [7412, 59], // poverty_inequality/2019/extreme_poverty_in_absolute_numbers__ravallion__2016__updated_with_world_bank__2019
    [7413, 59], // economics/2016/eci_country_rankings__observatory_of_economic_complexity__2016__and_the_atlas_of_economic_complexity__2016
    [7414, 59], // plastic_waste/2015/plastic_waste__jambeck_et_al__2015
    [7415, 59], // demography/2021/share_of_one_person_households__owid_based_on_un_and_other_sources
    [7416, 59], // technology/2004/technology_diffusion__comin_and_hobijn__2004__and_others
    [7417, 59], // economics/2016/long_term_productivity__bergeaud_cette_and_lecat__2016
    [7418, 59], // health/2021/childhood_vaccination_policies__vanderslott_et_al__2021
    [7419, 59], // health/2019/deaths_attributed_to_air_pollution__lelieveld_et_al__2019
    [7420, 59], // tourism/2019/air_travel_trips_per_capita__airbus__2019
    [7421, 59], // biodiversity/2018/global_bleaching_events__hughes_et_al__2018
    [7422, 59], // food/2018/food_emissions_by_life_cycle_stage__poore_and_nemecek__2018
    [7423, 59], // health/2023/influenza_vaccination_rates_in_over_65s__oecd
    [7424, 59], // trade/2014/world_trade_based_on_own_estimates__pct_of_gdp__klasing_and_milionis__2014__split
    [7425, 59], // biodiversity/2020/marine_stocks_by_region_and_taxa__ramlegacy
    [7426, 59], // energy/2021/consumption_based_energy__kulionis__2021
    [7427, 59], // biodiversity/2022/rhino_populations__afrsg__and__other_sources__2022
    [7428, 59], // agriculture/2021/long_term_land_use__taylor_and_rising
    [7429, 59], // economics/2018/global_preferences_survey__gps__falk__becker__dohmen__enke__huffman__and_sunde__2018
    [7430, 59], // food/2019/global_fish_catch_by_end_use__fishstat_via_seaaroundus
    [7431, 59], // bank_of_england/2020-01-21/a_millennium_of_macroeconomic_data__bank_of_england__2016
    [7432, 59], // technology/2019/daily_hours_spent_with_digital_media_per_adult_user__us__bond_internet_trends__2019
    [7433, 59], // plastic_pollution/2019/missing_plastic_budget__lebreton_et_al__2019
    [7434, 59], // agriculture/2014/excess_fertilizers__west_et_al__2014
    [7435, 59], // agriculture/2017/livestock_counts__hyde_and_fao__2017
    [7436, 59], // economics/2017/gdp_in_england__using_boe__2017
    [7437, 59], // health/2017/absolute_deaths_from_ambient_pm2_5_air_pollution__state_of_global_air
    [7438, 59], // health/2021/lead_blood_concentrations_in_usa__us_cdc
    [7439, 59], // health/2020/wellcome_global_monitor_2020__covid_19__trust_questions
    [7440, 59], // smoking/2012/smoking_prevalence_and_cigarette_consumption__ihme__ghdx__2012
    [7441, 59], // emissions/2021/ghg_emissions_from_food__crippa_et_al__2021
    [7442, 59], // food/2018/global_meat_projections_to_2050__fao
    [7443, 59], // health/2017-04-10/health_coverage__ilo__2014
    [7444, 59], // food/2018/environmental_impact_of_milks__poore_and_nemecek__2018
    [7445, 59], // food/2021/global_hunger_index__2021
    [7446, 59], // labor/2017/gender_wage_gap__oecd__2017
    [7447, 59], // emissions/2019/deforestation_emissions_embedded_in_trade__pendrill_et_al__2019
    [7448, 59], // food/2016/meat_conversion_efficiencies__alexander_et_al__2016
    [7449, 59], // energy/2017/renewable_investment_as_pct_of_gdp__bnep_and_world_bank
    [7450, 59], // energy/2020/deaths_per_twh_energy_production
    [7451, 59], // agriculture/2017/water_withdrawals_and_consumption__aquastat
    [7452, 59], // trade/2018-03-19/value_of_global_merchandise_imports_and_exports__fouquin_and_hugot__cepii_2016__national_data
    [7453, 59], // journalism/2022/world_press_freedom_index__reporters_sans_frontieres__2022
    [7454, 58], // emissions/2026-03-05/gdp_and_co2_decoupling
    [7455, 58], // emissions/2026-02-11/emissions_by_custom_sector
    [7456, 58], // emissions/2026-03-04/emissions_by_custom_sector
    [7457, 59], // education/2018-02-09/male_to_female_ratio_high_school_courses_in_usa__goldin_et_al
    [7458, 59], // health/2017-09-11/year_of_smallpox_eradication_by_country__who__1988
    [7459, 59], // energy/2017-10-18/long_term_per_capita_fossil_fuels__owid_based_on_un__gapminder__bp__etemad__and__luciana
    [7460, 59], // violence/2017-11-28/sexual_violence__unicef__2017
    [7461, 59], // agriculture/2017-08-10/forestry_area__fao__2017
    [7462, 59], // labor/2017-09-27/incidence_of_child_labor__england__italy__us__world__cunningham_and_viazzo__1996__and_others
    [7463, 59], // biodiversity/2022-12-07/eu_wild_bird_populations__eurostat__2022
    [7464, 59], // forests/2020-12-31/indonesian_deforestation_drivers__austin_et_al__2019
    [7465, 59], // human_rights/2020/human_rights_protection__fariss_et_al__2020
    [7466, 59], // poverty_inequality/2021-02-01/reconstruction_of_historical_global_extreme_poverty_rates__1820_2017__roser_and_hasell__2021__and_world_bank__2020
    [7467, 59], // education/2017-11-28/corporal_punishment_in_schools__longitudinal_evidence_from_ethiopia__india__peru_and_vietnam__unicef_2015
    [7468, 59], // food/2017/coefficient_of_variation__cv__in_caloric_intake
    [7469, 59], // labor/2017-04-22/labor_force_participation_rates_of_men_age_65_and_over_in_the_us__owid_based_on_short__2002__and_oecd
    [7470, 59], // labor/2017-03-21/us_female_labor_force_participation_1890_2005__olivetti__2013
    [7471, 59], // energy/2017-06-19/solar_pv_systems_costs__barbose__and__darghouth__2016
    [7472, 59], // violence/2017-12-05/child_violence__ending_violence_in_childhood_report__2017
    [7473, 59], // economics/2019-06-26/firms_with_financial_constraints__world_bank_enterprise_survey__2019
    [7474, 59], // labor/2019-11-04/job_search_methods_us__pew_research_center__2015
    [7475, 59], // smoking/2017/smoking_cigarette_sales__international_smoking_statistics__2017
    [7476, 59], // health/2018-04-27/alcohol_expenditure_in_the_usa_long_term__usda__2018
    [7477, 59], // economics/2019-09-04/global_revenue_statistics_database__oecd__2018
    [7478, 59], // health/2017-07-23/prevalence_of_vitamin_a_deficiency_in_children__who__2017
    [7479, 59], // biodiversity/2022-12-12/drivers_of_recovery_in_european_bird_species__zsl__2022
    [7480, 59], // food/2020-02-05/share_of_food_lost_by_food_type_and_region__fao__2019
    [7481, 59], // tourism/2019/tourism_data_by_world_region__unwto__2019
    [7482, 59], // forests/2020-11-10/tropical_deforestation_by_country_or_region__pendrill_et_al__2019
    [7483, 59], // ggdc/2017-08-03/share_of_industry_in_gdp_at_constant_2005_prices__ggdc__split
    [7484, 59], // working_hours/2017-04-14/home_production_working_hours_per_week_in_the_us__by_demographic_group__ramey__2009__split
    [7485, 59], // plastic_waste/2022-09-01/ocean_waste_by_item
    [7486, 59], // economics/2016-12-15/oecd__consumption_tax_trends_2016
    [7487, 59], // health/2017/death_rate_by_age_group_england_and_wales__ons
    [7488, 59], // biodiversity/2020-12-01/change_in_marine_mammal_populations__duarte_et_al__2020
    [7489, 59], // emissions/2021-01-28/carbon_opportunity_costs_by_food__searchinger_et_al__2018
    [7490, 59], // energy/2017-10-01/lighting_efficiency_in_uk__owid_based_on_fouquet__and__pearson__2007
    [7491, 59], // economics/2020-10-01/historical_estimates_of_number_of_people_living_at_different_income_thresholds_globally__owid_based_on_maddison_project_database_2020__gcip_and_van_zanden_et_al__2014
    [7492, 59], // agriculture/2017-08-28/agri_environmental_indicators__energy__fao__2017
    [7493, 59], // climate/2018-07-01/ozone_and_chlorine_projections_to_2100__scientific_assessment__2014
    [7494, 59], // plastic_pollution/2021-04-30/plastic_pollution_by_top_50_rivers__meijer_et_al__2021
    [7495, 59], // violence/2017-12-19/violent_discipline_in_the_us__us_general_social_survey__2017
    [7496, 59], // poverty_inequality/2018-10-01/gini_index_around_1990_and_2015__povcal__2018__and_chartbook__2017
    [7497, 59], // forests/2020-10-28/forest_transition_phase__pendrill_et_al__2019
    [7498, 59], // health/2016-07-19/percentage_of_persons_without_health_insurance__council_of_economic_advisers_and_national_center_for_health_statistics
    [7499, 59], // plastic_waste/2018-09-01/recycled_plastic_exports__brooks_et_al__2018
    [7500, 59], // plastic_waste/2018-08-01/plastic_discarded__recycled__incinerated__geyer_et_al__2017
    [7501, 59], // economics/2018-03-21/employment_and_gender_attitudes__pew_research_centre__2012
    [7502, 59], // labor/2017-07-31/child_labor_in_us__long__1958
    [7503, 59], // violence/2013/ethnographic_and_archaeological_evidence_on_violent_deaths
    [7504, 59], // demography/2018/percentage_of_americans_living_alone__by_age__ipums
    [7505, 59], // health/2021-11-29/clinical_trial_results_reporting_by_country__eu_ctr__dal_re_et_al__2021
    [7506, 59], // economics/2018-12-03/gini_index_in_1980__1990__and__2015__gcip__2018
    [7507, 59], // waste/2018-03-16/environment__municipal_waste__generation_and_treatment
    [7508, 59], // education/2017-11-06/basic_reading_and_maths_skills__world_development_report__2018
    [7509, 59], // health/2017-07-20/prevalence_of_weight_categories_in_females__ncdrisc__2017
    [7510, 59], // health/2019-02-14/alcohol_consumption_by_type_since_1890__alexander__and__holmes__2017
    [7511, 59], // health/2020-11-01/swedish_covid_19_deaths_comparison
    [7512, 59], // working_hours/2018-06-28/new_estimates_of_hours_of_work_per_week__1900_1957__jones__1963
    [7513, 59], // demography/2013-04-01/international_historical_statistics__births_per_1_000__brian_mitchell__2013
    [7514, 59], // economics/2019-09-04/corporate_tax_revenue__ictd_unu_wider_grd__2019
    [7515, 59], // health/2019-09-01/relative_change_in_maternal_mortality_ratio__world_bank
    [7516, 59], // biodiversity/2021-04-23/caribbean_reefs_with_acropora_corals_present__cramer_et_al__2020
    [7517, 59], // economics/2018-09-18/extreme_poverty_share_to_2030__crespo_cuaresma__2018
    [7518, 59], // energy/2020-09-11/energy_efficiency_by_passenger_mode_in_usa__bts
    [7519, 59], // health/2021-11-29/randomized_controlled_trials_published_in_high_impact_medical_journals
    [7520, 59], // biodiversity/2021-06-01/fish_discards__un_fao
    [7521, 59], // demography/2017-09-15/us_opinion_on_wives_working_1936_1998__owid_compilation
    [7522, 59], // economics/2017/genuine_saving_estimates__blum_ducoing_mclaughlin__2017
    [7523, 59], // climate/2018-11-07/economic_losses_from_disasters_as_a_share_of_gdp__pielke__2018
    [7524, 59], // agriculture/2016-01-01/half_index__land_use__alexander_et_al__2016
    [7525, 59], // economics/2018-06-02/gender_wage_gap__assigning_zeros_for_no_work
    [7526, 59], // economics/2017-08-25/output_of_key_industries_in_england__using_bank_of_england__2017
    [7527, 59], // health/2018-03-24/drinking_habits_in_great_britain__uk_ons
    [7528, 59], // energy/2017-08-01/hubberts_peak__cavallo__and__eia
    [7529, 59], // labor/2017/female_labor_force_participation_rate__owid__2017
    [7530, 59], // health/2018-02-07/deaths_from_smallpox_per_million_population__edwardes__1902
    [7531, 59], // transport/2017-07-11/non_commercial_flight_distance_records__wikipedia
    [7532, 59], // poverty_inequality/2021-01-27/top_marginal_income_tax_rate__world_inequality_report__2018
    [7533, 59], // demography/2018-01-31/number_of_deaths_in_england_and_wales_by_age__ons
    [7534, 59], // labor/2018/average_effective_age_of_retirement__by_gender__oecd__2018
    [7535, 59], // biodiversity/2010/whale_populations__pershing_et_al__2010
    [7536, 59], // economics/2017-10-01/wealth_per_capita_by_component_for_various_country_groupings__world_bank__2017
    [7537, 59], // demography/2018-03-21/historical_gender_equality_index__how_was_life__2014
    [7538, 59], // agriculture/2017/global_freshwater_use_since_1900__igb
    [7539, 59], // journalism/2022-03-08/press_freedom__freedom_house__2017
    [7540, 59], // economics/2018-03-22/womens_economic_opportunity_2012__economist_intelligence_unit__2012
    [7541, 59], // demography/2017-06-01/crude_birth_and_death_rates__per_1_000__england_and_wales_1541_2015__wrigley_and_schofield__mitchell__uk_ons
    [7542, 59], // labor/2017-09-27/child_labor__world_1950_1995__basu__1999
    [7543, 59], // health/2021-09-01/lead_concentrations_in_paint__ipen__2021
    [7544, 59], // health/2018-04-17/alcohol_consumption_in_usa_since_1850__niaaa
    [7545, 59], // food/2021/environmental_impacts_of_seafood__gephart_et_al__2021
    [7546, 59], // economics/2017-05-12/swedish_historical_national_accounts__schon_and_krantz__2007__2012__2015
    [7547, 59], // working_hours/2017-09-19/female_to_male_ratio_of_time_devoted_to_unpaid_care_work__oecd__2014__split
    [7548, 59], // democracy/2017-09-24/trust__eurostat
    [7549, 59], // violence/2017-09-29/violent_discipline__unicef__2017
    [7550, 59], // energy/2017-07-17/public_support_and_opposition_to_nuclear_energy__ipsos_mori__2011
    [7551, 59], // economics/2016-09-22/tax_composition__todaro_and_smith__2014
    [7552, 59], // trade/2018-03-19/share_of_world_merchandise_trade_by_type_of_trade__fouquin_and_hugot__cepii_2016__dyadic_data
    [7553, 59], // education/2016-06-29/oecd__education_statistics__2017
    [7554, 59], // climate/2018-09-20/wildfire_data_in_the_us__nifc
    [7555, 59], // labor/2017-09-27/child_labor_uk__historic__cunningham__h__and_viazzo__p_p__1996
    [7556, 59], // demography/2020-10-01/labour_force_dependency_ratio__iiasc
    [7557, 59], // education/2018-05-16/literacy_rate__pct_of_total_respondents__dhs_surveys
    [7558, 59], // health/2019-11-11/streptococcus_caused_deaths_in_children_under_5__wahl__2018
    [7559, 59], // climate/2022-09-10/young_people_opinions_climate_change__hickman_et_al__2021
    [7560, 59], // agriculture/2017-08-10/projections_of_peak_agricultural_land__fao__2006__oecd__2012__mea__2005
    [7561, 59], // health/2018-03-15/number_and_percentage_of_current_smokers__by_sex__american_lung_association__2011
    [7562, 59], // artificial_intelligence/2022-12-01/ai_index_report__2022
    [7563, 59], // biodiversity/2022-12-14/rhino_poaching_rates__afrsg__2019
    [7564, 59], // economics/2018-02-22/labor_productivity_per_hour__hill__thomas__dimsdale__2016__bank_of_england
    [7565, 59], // economics/2016-09-21/revenue_shares_from_tax__flora__1983__and_ictd__2016
    [7566, 59], // economics/2016-09-20/tax_revenue__piketty__2014
    [7567, 59], // health/2011/air_pollution_by_city__fouquet_and_dpcc__2011
    [7568, 59], // health/2017-11-15/health_insurance_coverage__us__us_current_population_survey__2014
    [7569, 59], // emissions/2018/emissions_intensity__and__value_added_by_sector__linus_et_al
    [7570, 59], // working_hours/2017-09-19/time_spent_on_domestic_work__un__2017__and_oecd__2014
    [7571, 59], // energy/2017-10-16/oil_production__etemad__and__luciana
    [7572, 59], // agriculture/2021/agricultural_total_factor_productivity__usda
    [7573, 59], // agriculture/2016-01-01/farm_size_distribution__lowder_et_al__2016
    [7574, 59], // economics/2017-10-01/relative_wages_of_craftsmen_to_labourers__1200_2000__clark__2005
    [7575, 59], // labor/2017-09-27/child_labor__world_ilo__ilo__2017
    [7576, 59], // poverty_inequality/2020/reconstruction_of_historical_poverty_trends_by_country__1820_2017__owid_based_on_maddison_project_database_2020_and_van_zanden_et_al__2014
    [7577, 59], // climate/2018-04-06/ozone_depletion_impacts_on_skin_cancer_incidence__slaper_et_al__1996
    [7578, 59], // health/2017-06-15/perceptions_of_spending_on_health_expenditure__ipsos__2016
    [7579, 59], // working_hours/2018-08-13/length_of_the_workday_in_1880__atack_and_bateman__1992
    [7580, 59], // economics/2017-04-16/real_gdp_per_capita__london_and_delhi__owid
    [7581, 59], // emissions/2017/emissions_air_pollutants_over_long_term__defra__and__epa
    [7582, 59], // economics/2019-04-04/share_of_women_in_top_income_groups__atkinson__casarico__and__voitchovsky__2018
    [7583, 59], // plastic_waste/2018-08-01/plastic_imports_by_china__and__impact_of_ban__brooks_et_al__2018
    [7584, 59], // climate/2017-04-22/weather_fatality_rates_in_the_us__owid_based_on_noaa_and_lopez_holle_and_population_data
    [7585, 59], // economics/2017-08-25/output_of_key_services_sectors_in_england__using_bank_of_england__2017
    [7586, 59], // economics/2016-09-22/top_marginal_income_tax_rate__reynolds__2008
    [7587, 59], // economics/2017-10-01/wealth_per_capita_by_component_by_country__world_bank__2017
    [7588, 59], // economics/2018-05-07/share_of_people_who_report_having_intentions_to_start_business__global_entrepreneurship_monitor
    [7589, 59], // geography/2018-04-15/terrain_ruggedness_index__nunn_and_puga__2012
    [7590, 59], // energy/2017-08-08/long_term_energy_transitions__energy_history__harvard__2016
    [7591, 59], // climate/2018-04-05/parties_to_montreal_protocol__unep__2023
    [7592, 59], // working_hours/2018-08-14/length_of_the_work_day__from_1890s_to_1991__costa__2000
    [7593, 59], // food/2020-02-22/calories_lost_by_food_group_and_region__wri__2013
    [7594, 59], // technology/2018-01-30/patents_awarded_in_england__scotland_and_wales__bottomley
    [7595, 59], // happiness/2017-04-25/life_satisfaction__eurobarometer__2017
    [7596, 59], // biodiversity/2021-06-01/north_atlantic_cod_catch__schijns_et_al__2021
    [7597, 59], // food/2018/food_miles_by_transport_method__poore_and_nemecek__2018
    [7598, 59], // energy/2017-10-06/coal_production__the_shift_project
    [7599, 59], // labor/2017/womens_weekly_earnings__bureau_of_labor_statistics__2017
    [7600, 59], // agriculture/2021-06-01/global_agricultural_productivity
    [7601, 59], // food/2018-01-25/meat_consumption_in_eu28__oecd__2018
    [7602, 59], // health/2016-01-01/health_insurance_coverage__tanzi__and__schuknecht__2000__split
    [7603, 59], // agriculture/2014-01-01/nitrogen_efficiency__lassaletta_et_al__2014
    [7604, 59], // agriculture/2016-01-01/average_farm_size__lowder_et_al__2016
    [7605, 59], // food/2022-03-15/ukraine_russia_contribution_to_global_food
    [7606, 59], // plastic_pollution/2018/plastic_bag_substitute_comparisons__danish_epa__2018
    [7607, 59], // agriculture/2017-07-01/land_under_cereal_production_index__world_bank__2017
    [7608, 59], // working_hours/2020-09-14/working_hours__bick_et_al__2019
    [7609, 59], // oecd/2023-03-01/oecd__trust_in_government
    [7610, 59], // plastic_waste/2017/plastic_waste_generation_by_country__owid_based_on_jambeck_et_al__and__world_bank
    [7611, 59], // economics/2017/productivity__level_of_gdp_per_capita_and_productivity
    [7612, 59], // health/2017-11-11/antibiotic_use_in_livestock_2030__boeckel_et_al__2017
    [7613, 59], // health/2019-09-18/annual_deaths_averted_by_pcv13__chen_et_al__the_lancet_global_health__2019
    [7614, 59], // health/2017-07-23/prevalence_of_vitamin_a_deficiency_in_pregnant_women__who__2009
    [7615, 59], // energy/2017-05-01/death_rate_from_energy_production__markandya__and__wilkinson__2007
    [7616, 59], // war/2022-09-05/biological_and_chemical_weapons_proliferation__owid_based_on_arms_control_association__2022__nuclear_threat_initiative__2022__center_for_nonproliferation_studies__2008__and_the_un__2022
    [7617, 59], // climate/2018-03-21/economic_impacts_of_1_5c__pretis_et_al
    [7618, 59], // agriculture/2017-07-01/cereal_yield_index__world_bank__2017__and__owid
    [7619, 59], // biodiversity/2021-03-23/wildlife_trade__scheffers_et_al__2019
    [7620, 59], // poverty_inequality/2022-11-01/inequality_among_world_citizens__bourguignon_and_morrisson__2002
    [7621, 59], // economics/2020-08-27/gdp_growth_from_previous_year__2020_q2__eurostat__oecd__national_sources
    [7622, 59], // demography/2018-11-19/infant_mortality_rates_in_uk__ons__2018
    [7623, 59], // health/2022-02-21/estimated_malaria_deaths
    [7624, 59], // health/2019-02-14/alcohol_consumption_since_1890__alexander__and__holmes__2017
    [7625, 59], // demography/2013-04-01/international_historical_statistics__deaths_per_1_000__brian_mitchell__2013
    [7626, 59], // labor/2017-10-17/incidence_of_managerial_or_professional_jobs_and_collective_bargaining_by_gender__blau_and_kahn__2017
    [7627, 59], // education/2018-08-08/relative_earnings_of_adults__by_educational_attainment__education_at_a_glance_2017__oecd_indicators__2017
    [7628, 59], // emissions/2021/ghg_emissions_from_food_by_life_cycle_stage__crippa_et_al__2021
    [7629, 59], // climate/2017-12-04/ozone_concentration_stateofglobalair
    [7630, 59], // labor/2017-10-17/unadjusted_female_male_hourly_wage_ratios_by_percentile__blau__kahn__2017
    [7631, 59], // democracy/2022-04-19/government_transparency_index__hollyer_et_al__2014
    [7632, 59], // trade/2018-03-14/difference_in_the_value_of_goods_exported_to_and_imported_by_the_us_for_2016__dots__2017
    [7633, 59], // health/2022-09-26/seasonal_influenza_mortality__glamor__2019
    [7634, 59], // emissions/2019/deforestation_in_trade__pendrill
    [7635, 59], // trade/2018-03-19/distribution_of_bilateral_and_unilateral_trade_partnerships__fouquin_and_hugot__cepii_2016
    [7636, 59], // economics/2020-10-01/historical_poverty_rates_by_region__owid_based_on_maddison_project_database_2020__van_zanden_et_al__2014__de_la_escosura__2012
    [7637, 59], // culture/2009/books__buringh_and_van_zanden__2009
    [7638, 59], // plastic_waste/2018-09-01/decomposition_times_of_marine_debris
    [7639, 59], // demography/2019-04-17/missing_women_estimates__bongaarts__and__guilmoto__2015
    [7640, 59], // human_rights/2021-06-14/laws_on_child_marriage__gender__institutions_and_development_database__gid_db__2019
    [7641, 59], // plastic_waste/2018-08-01/plastic_importers_to_china__brooks_et_al__2018
    [7642, 59], // working_hours/2018-06-07/the_allocation_of_time_over_five_decades__aguiar_and_hurst__2006
    [7643, 59], // plastic_waste/2022-09-01/ocean_waste_global_top10
    [7644, 59], // energy/2017-10-16/gas_production__etemad__and__luciana
    [7645, 59], // labor/2017-05-17/child_labor_in_us__economic_history_association__2017
    [7646, 59], // health/2018-05-07/health_provider_absence_rates__chaudhury__hammer__kremer__muralidharan__and_rogers__2006
    [7647, 59], // health/2017-12-04/deaths_from_smalllpox_and_all_causes_in_london_1629_1902
    [7648, 59], // biodiversity/2022-12-05/whale_catch__rocha_et_al__iwc
    [7649, 59], // trade/2018-03-19/current_gdp__british_pounds__fouquin_and_hugot__cepii_2016
    [7650, 59], // agriculture/2021-06-01/global_agricultural_production_by_farm_size__riccardi_et_al__2018
    [7651, 59], // health/2022-04-01/polio_vaccine_costs_in_low_income_countries
    [7652, 59], // health/2019-05-19/rotavirus_deaths_and_cases_in_under_5s__ihme__2018
    [7653, 59], // economics/2018-11-01/gini_index_around_2000_and_2015__povcal_2018_and_chartbook_2017
    [7654, 59], // agriculture/2017/population_fed_by_haber_bosch_fertilizers__fao__2017
    [7655, 59], // economics/2016-09-20/government_revenue__wallis__2000
    [7656, 59], // economics/2018-10-01/country_programmable_aid__cpa__from_2000_2019__oecd__2018
    [7657, 59], // labor/2019-10-30/proportion_of_unemployed_using_specific_search_methods__bachmann_and_baumgarten__2013
    [7658, 59], // biodiversity/2022-12-07/international_whaling_commissions_members_by_year__2022
    [7659, 59], // health/2018-02-16/year_of_maternal_and_neonatal_tetanus__mnt__elimination__who_and_kiwanis__2018
    [7660, 59], // energy/2020/coal_output_and_employment_in_uk__beis__2020
    [7661, 59], // economics/2017/uk_nominal_wage_data__bank_of_england__2017
    [7662, 59], // working_hours/2020-09-16/working_hours__oecd__2020
    [7663, 59], // climate/2018-01-01/ozone_depleting_emissions_since_1960__scientific_assessment__2014
    [7664, 59], // cdc/2024-01-01/drug_overdose_deaths_in_the_us__cdc_wonder
    [7665, 59], // oecd/2018-02-20/air_pollutant_emissions__oecd
    [7666, 59], // clio_infra/2017-09-09/clio_infra__biological_standards_of_living__baten_and_blum__2015
    [7667, 59], // demography/2019-04-04/sex_ratio_at_birth_by_birth_order_in_s_korea__and__china__jiang_et_al__2017__and__nso_korea
    [7668, 59], // clio_infra/2017-09-09/clio_infra__human_capital
    [7669, 59], // air_quality/2018-01-01/air_pollution_sources_in_the_uk__defra
    [7670, 59], // un_peacekeeping/2022-02-24/united_nations_peacekeeping
    [7671, 59], // fisheries/2018-03-08/fishery_catch_breakdown__pauly_and_zeller__2016
    [7672, 59], // unctad/2017-10-12/number_of_parties_to_multilateral_environmental_agreements__unctad
    [7673, 59], // technology/2017-11-30/usa_patents_granted__us_patent__and__trademark_office
    [7674, 59], // cdc/2018-02-01/_20th_century_deaths_in_us__cdc
    [7675, 59], // biodiversity/2022-12-12/uk_butterfly_populations__uk_ons
    [7676, 59], // bank_of_england/2017-08-25/output_of_key_industrial_sectors_in_england__bank_of_england__2017
    [7677, 59], // worldbank_wdi/2017-11-14/world_bank_se4all_database__energy_efficiency
    [7678, 59], // forests/2020-11-15/drivers_of_forest_loss_in_brazil_legal_amazon__tyukavina_et_al__2017
    [7679, 59], // tax/2016-09-21/tax_composition__arroyo_abad__and_p__lindert__2016
    [7680, 59], // labor/2016-02-18/child_labor_italy__historic__toniolo__g__and__vecchi__g__2007
    [7681, 59], // climate/2018-01-01/economic_impacts_of_2c__pretis_et_al__2018
    [7682, 59], // energy/2017-06-26/long_term_energy_transition_in_europe__gales_et_al__2007
    [7683, 59], // archaeology/2020-12-11/archaeological_land_use__stephens_et_al__2019
    [7684, 59], // aviation_safety_network/2019-01-10/aviation_accidents_and_fatalities_by_flight_phase__asn__2019
    [7685, 59], // transport/2021-01-01/european_vehicle_passenger_sales__icct__2021
    [7686, 59], // plastic_waste/2021-01-01/ocean_waste_items_by_region
    [7687, 59], // forests/2020-11-10/deforestation_by_commodity__pendrill_et_al__2019
    [7688, 59], // trade/2018-03-19/split_of_exports_to_different_country_groups__owid_calculations_based_on_fouquin_and_hugot__cepii_2016__dyadic_data
    [7689, 59], // health/2017-07-24/hidden_hunger_index_in_pre_school_children__muthayya_et_al__2013
    [7690, 59], // fao/2017-01-01/fao_2030_50_projections_of_arable_land__fao__2017
    [7691, 59], // health/2018-04-19/mental_health_as_risk_factor_for_substance_use__swendsen_et_al__2010
    [7692, 59], // news/2017-06-30/newsworthiness_of_disasters_by_disaster_type_and_region__eisensee_and_stromberg__2007
    [7693, 59], // fisheries/2021-01-01/fish_catch_in_the_uk__thurstan_et_al__2009
    [7694, 59], // energy/2021-01-01/coal_phase_out__ppca__beyondcoal_and_other_sources
    [7695, 59], // biodiversity/2021-09-29/marine_protected_areas__wdpa
    [7696, 59], // eat_lancet/2021-06-07/eat_lancet_diet_composition__grams_per_capita_per_day
    [7697, 59], // corruption/2016-10-13/diplomatic_parking_violations__fisman_and_miguel__2007__split
    [7698, 59], // agriculture/2021-01-11/soil_lifespans__evans_et_al__2020
    [7699, 59], // fao/2021-07-30/employment_in_fisheries_and_aquaculture__un_fao__2021
    [7700, 59], // usda_nass/2021-01-01/long_term_corn_production_and_yield_in_the_us__us_census_bureau__usda
    [7701, 59], // trade/2018-07-20/world_trade__upper_bound__pct_of_gdp__estevadeordal__frantz__and_taylor__2003__split
    [7702, 59], // oecd/2015-08-18/transport_and_communication_costs__oecd_economic_outlook__2007
    [7703, 59], // climate/2021-04-13/coral_bleaching_events_by_enso_phase__hughes_et_al__2018
    [7704, 59], // working_hours/2020-11-12/working_hours_by_income__bick_et_al__2018
    [7705, 59], // oecd/2020-11-05/time_use_across_activities__oecd_gender_data__2020
    [7706, 72], // urbanization/2026-02-01/ghsl_stats_in_the_city
    [7707, 59], // health/2017-08-01/us_maternal_mortality_and_flfp_index__owid__2017
    [7708, 59], // education/2018-02-20/unesco_metadata_on_literacy__uis__2017
    [7709, 59], // waste/2018-02-15/waste_production_and_management
    [7710, 59], // working_hours/2018-08-24/long_run_time_use_in_norway__by_sex__norway_statistics
    [7711, 59], // biodiversity/2022-12-05/whale_catch_by_decade__rocha_et_al__and__iwc
    [7712, 59], // plastic_waste/2017-11-22/plastic_waste__jambeck_et_al__2015
    [7713, 59], // working_hours/2017-01-01/female_weekly_hours_worked__oecd__2017
    [7714, 59], // poverty_inequality/2018-02-27/gini_coefficient__equivalized_income_after_tax_and_transfers__chartbook_of_economic_inequality__2017
    [7715, 59], // oecd/2017-10-01/labour_cost_ratio__45_54_year_old_population__2009__oecd__2012
    [7716, 59], // health/2018-01-01/prevalence_of_alcohol_drinking_in_the_usa__cdc
    [7717, 59], // trade/2015-07-07/international_historical_statistics__european_trade__brian_mitchell__2015
    [7718, 59], // transport/2018-03-07/german_road_deaths_and_accidents__destatis
    [7719, 59], // biodiversity/2018-11-16/biomass_and_taxa_abundance__bar_on_et_al__2018
    [7720, 59], // crime/2017-10-24/violent_victimization__us_bureau_of_justice_statistics__2017
    [7721, 59], // health/2018-05-13/smallpox_cases_reported_and_revised__fenner_et_al__1988
    [7722, 59], // agriculture/2018-01-16/agricultural_policy_support__agrimonitor__2017
    [7723, 59], // plastic_waste/2018-01-01/surface_ocean_plastic_by_mass__eriksen_et_al__2014
    [7724, 59], // energy/2021-01-01/number_of_people_with_and_without_energy_access__owid_based_on_world_bank__2021
    [7725, 59], // plastic_waste/2018-01-01/plastic_waste_generation_by_country__owid_based_on_jambeck_et_al__and__world_bank
    [7726, 59], // economics/2017-01-01/wealth__total__by_component_for_various_country_groupings__world_bank__2017
    [7727, 59], // energy/2017-11-01/solid_fuel_use_for_cooking_by_region__bonjour_et_al__2013
    [7728, 59], // trade/2015-12-09/intercontinental_trade__costa__palma_and_reis__2015
    [7729, 59], // plastic_waste/2018-01-01/surface_ocean_plastic_by_particle_count__eriksen_et_al__2014
    [7730, 59], // plastic_waste/2018-01-01/plastic_product_lifetime__production__waste_by_source__geyer_et_al__2017
    [7731, 59], // demography/2019-11-15/percentage_of_adults_living_alone_in_the_us_and_canada__us_census_bureau__and__statistics_canada
    [7732, 59], // oecd/2017-01-01/proportion_of_45_54_year_olds_with_tertiary_education_2009__oecd__2012
    [7733, 59], // health/2018-04-22/depression_prevalence_by_education__oecd
    [7734, 59], // health/2017-07-20/prevalence_of_weight_categories_in_males__ncdrisc__2017
    [7735, 59], // health_expenditure/2017-11-15/health_expenditure_us_1929_2013_public__us_census_and_wdi__2013
    [7736, 59], // labor/2017-11-01/lowest_paying_occupations__percent_female__nwlc__2014
    [7737, 59], // health/2017-10-04/market_share_of_iodized_salt_in_european_countries__european_commission__2006
    [7738, 59], // health/2018-05-12/smallpox_cases_by_country_1920_1977
    [7739, 59], // health/2017-07-24/prevalence_of_zinc_deficiency__wessells_et_al__2012
    [7740, 59], // health_expenditure/2017-11-15/health_expenditure_us_1929_2013_private__us_census_and_wdi__2013
    [7741, 59], // happiness/2022-03-07/interpersonal_trust__general_social_survey__gss
    [7742, 59], // economics/2018-03-21/inheritance_for_women__how_was_life__2014
    [7743, 59], // happiness/2019-11-13/friends_and_family_support__oecd_based_on_gallup__2016
    [7744, 59], // happiness/2017-11-29/clark__fleche__and__senik__happiness_inequality
    [7745, 59], // agriculture/2017-01-01/fertilizer_use_per_hectare_of_land__fao__and__federico
    [7746, 59], // food/2017-05-23/prevalence_of_undernourishment_in_developing_countries__fao__food_security_indicators__2017
    [7747, 59], // fisheries/2021-01-01/trawling_by_region__amoroso_et_al__2018
    [7748, 59], // biodiversity/2022-12-07/international_whaling_commission_status__iwc__2022
    [7749, 59], // working_hours/2018-06-28/time_spent__participation_time__and_participation_rates__eurostat
    [7750, 59], // trade/2018-02-06/total_merchandise_trade_as_share_of_gdp__fouquin_and_hugot__cepii_2016__split
    [7751, 59], // trade/2018-03-02/total_merchandise_trade_as_a_share_of_gdp__oecd__2016__split
    [7752, 59], // labor/2019-10-02/methods_used_by_employed_workers_to_find_their_current_jobs__pellizzari__2010
    [7753, 59], // biodiversity/2021-02-26/global_wildlife_trade__harfoot_et_al__2018
    [7754, 59], // oecd/2019-05-04/corporate_income_tax__cit__corporate_tax_statistics_database__ctsd__oecd__2019
    [7755, 59], // oecd/2018-01-01/developmental_food_aid__oecd__2018
    [7756, 59], // health/2021-11-29/clinical_trials_results_reporting__eu_ctr__dal_re__2021
    [7757, 59], // trade/2018-03-14/total_merchandise_trade_as_share_of_gdp__dots__2017__split
    [7758, 59], // working_hours/2020-10-13/working_hours__boe__2016
    [7759, 59], // energy/2021-01-01/lead_petrol_banned
    [7760, 59], // trade/2018-02-21/total_merchandise_trade_as_share_of_gdp__nber_united_nations_1962_2000__split
    [7761, 59], // trade/2018-01-15/total_merchandise_trade_as_share_of_gdp__cow_v_4_0_national__2016__split
    [7762, 59], // happiness/2021-05-25/gallup_world_poll__someone_to_help_you
    [7763, 59], // health/2021-01-01/lead_blood_concentrations_in_lmic__ericson_et_al__2021
    [7764, 59], // poverty_inequality/2018-09-17/extreme_poverty_2030_projections_by_ssp__crespo_et_al__2018
    [7765, 59], // trade/2018-03-05/total_goods_trade_as_a_share_of_gdp__eurostat__2016__split
    [7766, 59], // labor/2017-08-01/female_labor_force_participation_index__owid__2017__split
    [7767, 72], // urbanization/2026-03-02/sdg_11_2_1
    [7769, 62], // lis/2026-03-16/luxembourg_income_study
    [7770, 79], // idmc/2026-01-19/internal_displacement
    [7771, 62], // wid/2026-02-10/world_inequality_database
    [7772, 72], // technology/2026-03-09/mobile_money
    [7773, 59], // democracy/2026-03-17/vdem
    [7774, 59], // democracy/2026-03-18/ert
    [7775, 79], // happiness/2026-03-16/happiness
    [7776, 62], // bls/2026-03-20/us_consumer_prices
    [7777, 59], // democracy/2026-03-23/fh
    [7778, 62], // unu_wider/2026-03-24/government_revenue_dataset
    [7779, 72], // us_census_bureau/2026-03-24/datacenter_construction
    [7780, 72], // artificial_intelligence/2026-01-30/mmlu
    [7781, 72], // artificial_intelligence/2026-03-23/yougov_job_automation
    [7782, 72], // artificial_intelligence/2026-03-23/yougov_robots
    [7783, 52], // democracy/2026-03-27/bti
    [7784, 79], // papers/2026-03-27/long_run_stunting
    [7785, 72], // artificial_intelligence/2026-03-30/robotaxis
    [7786, 62], // oecd/2026-04-01/government_at_a_glance
    [7787, 79], // atus/2026-03-10/atus_time_spent_with
    [7788, 52], // democracy/2026-04-02/lexical_index
    [7789, 72], // artificial_intelligence/2026-04-02/nvidia_revenue
    [7790, 72], // gallup/2026-04-03/ai_indicator
    [7791, 72], // eurostat/2026-04-07/generative_ai_use
    [7792, 72], // artificial_intelligence/2026-04-07/ai_diffusion_msft
    [7793, 72], // aviation/2026-04-02/air_traffic
    [7794, 62], // wb/2026-03-25/poverty_projections
    [7795, 62], // wb/2026-03-24/world_bank_pip
    [7796, 58], // animal_welfare/2026-04-16/chick_culling_laws
    [7797, 72], // ifr/2026-04-10/robot_density
    [7798, 62], // un/2026-04-08/child_labor_report
    [7799, 79], // biodiversity/2026-04-16/cherry_blossom
    [7800, 79], // gfs/2026-04-08/gfs_wave_two
    [7801, 62], // imf/2026-04-22/world_economic_outlook
    [7802, 62], // oecd/2026-04-23/income_distribution_database
    [7803, 72], // artificial_intelligence/2026-04-20/ai_index
    [7804, 58], // energy/2026-04-24/global_historical_electricity_scaling
    [7805, 58], // energy/2026-04-24/electricity_mix
    [7806, 58], // energy/2026-04-24/uk_historical_electricity
    [7807, 58], // artificial_intelligence/2026-04-24/energy_ai
    [7808, 62], // sipri/2026-04-27/military_expenditure
    [7809, 72], // climate/2026-04-20/yearly_burned_area
    [7810, 58], // animal_welfare/2026-04-28/eggs_and_hens_statistics
    [7811, 72], // artificial_intelligence/2026-04-27/cset
    [7812, 58], // emdat/2026-04-30/natural_disasters_global_by_deaths
    [7813, 58], // emdat/2026-04-30/natural_disasters_impact
    [7814, 58], // emdat/2026-04-30/natural_disasters_global_by_type
    [7815, 58], // emdat/2026-04-30/natural_disasters
    [7816, 72], // artificial_intelligence/2026-04-27/energy_ai
    [7817, 52], // biodiversity/2024-10-30/fish_stocks
    [7818, 58], // unece/2026-05-04/life_cycle_assessment_of_electricity
    [7819, 58], // agriculture/2026-02-25/decoupling_food_production_and_land_use
    [7820, 58], // agriculture/2026-02-20/decoupling_food_supply_and_land_use
    [7821, 58], // energy/2026-05-05/primary_energy_consumption
    [7822, 58], // energy/2026-05-05/fossil_fuels
    [7823, 58], // rff/2026-05-08/emissions_weighted_carbon_price
    [7824, 58], // rff/2026-05-08/world_carbon_pricing
    [7825, 62], // child_labor/2026-05-08/child_labor_long_run
    [7826, 59], // core_econ/2020-07-29/te_17_13_gov
    [7827, 59], // core_econ/2018-09-21/te_7_1
    [7828, 59], // core_econ/2019-03-06/figure_22_16_updated_democracy
    [7829, 59], // core_econ/2020-07-29/figure_17_28_unemployment
    [7830, 59], // core_econ/2019-03-01/te_13_19a_2_capital
    [7831, 59], // core_econ/2019-02-02/figure_18_7_updated
    [7832, 59], // core_econ/2020-07-24/te_13_3_unemployment
    [7833, 59], // core_econ/2018-09-21/figure_3_21_2nd_version
    [7834, 59], // core_econ/2019-05-05/te_17_19
    [7835, 59], // core_econ/2019-05-02/te_1_6b
    [7836, 59], // core_econ/2019-03-06/te_20_25b_gdp
    [7837, 59], // core_econ/2019-05-06/espp_1_9
    [7838, 59], // core_econ/2018-09-20/figure_4_9a
    [7839, 59], // core_econ/2018-09-15/figure_2_18_a
    [7840, 59], // core_econ/2020-07-25/te_13_20b
    [7841, 59], // core_econ/2018-09-21/te_9_22
    [7842, 59], // core_econ/2020-07-28/te_14_1_gov
    [7843, 59], // core_econ/2019-03-06/figure_22_17_democracy
    [7844, 59], // core_econ/2019-03-01/te_13_19a_2_consumption
    [7845, 59], // core_econ/2019-05-05/figure_17_19_updated
    [7846, 59], // core_econ/2019-03-01/figure_15_20_centralbank
    [7847, 59], // core_econ/2020-07-25/te_13_20a
    [7848, 59], // core_econ/2019-05-05/figure_17_21_updated
    [7849, 59], // core_econ/2020-07-29/figure_17_28_interest_rate
    [7850, 59], // core_econ/2019-07-10/te_19_30a_2
    [7851, 59], // core_econ/2019-02-03/te_20_3
    [7852, 59], // core_econ/2018-09-15/figure_2_10
    [7853, 59], // core_econ/2020-07-17/figure_19_30c
    [7854, 59], // core_econ/2020-07-29/te_17_16_cpi
    [7855, 59], // core_econ/2020-07-29/owid_17_8_cpi
    [7856, 59], // core_econ/2020-07-08/tesa_13_9b
    [7857, 59], // core_econ/2019-03-06/te_20_25a_co2
    [7858, 59], // core_econ/2019-02-03/owid_21_3
    [7859, 59], // core_econ/2019-03-07/te_14_15
    [7860, 59], // core_econ/2019-03-01/te_13_19b_2_capital
    [7861, 59], // core_econ/2019-03-01/te_13_19b_2_consumption
    [7862, 59], // core_econ/2019-03-01/te_13_19b_2_gdp
    [7863, 59], // core_econ/2018-09-21/te_9_19
    [7864, 59], // core_econ/2019-02-02/figure_18_23_updated
    [7865, 59], // core_econ/2019-02-03/te_20_19a
    [7866, 59], // core_econ/2020-07-24/te_17_4
    [7867, 59], // core_econ/2019-03-06/figure_22_16_updated_hours
    [7868, 59], // core_econ/2018-09-27/te_13_1
    [7869, 59], // core_econ/2020-07-24/figure_19_7
    [7870, 59], // core_econ/2018-09-27/te_13_9a
    [7871, 59], // core_econ/2020-06-25/figure_15_3
    [7872, 59], // core_econ/2019-01-07/figure_19_11_2
    [7873, 59], // core_econ/2020-07-02/figure_17_1c_1
    [7874, 59], // core_econ/2020-07-24/te_13_3_gdp
    [7875, 59], // core_econ/2020-07-29/te_17_13_union
    [7876, 59], // core_econ/2019-05-06/figure_19_1__version2
    [7877, 59], // core_econ/2019-03-06/te_20_25a_gdp
    [7878, 59], // core_econ/2020-07-29/owid_17_8_unemp_gov
    [7879, 59], // core_econ/2020-07-16/te_19_30b_1
    [7880, 59], // core_econ/2018-09-17/figure_3_21
    [7881, 59], // core_econ/2018-09-20/figure_4_9b
    [7882, 59], // core_econ/2019-01-08/figure_19_14
    [7883, 59], // core_econ/2018-11-18/figure_16_14_2
    [7884, 59], // core_econ/2019-01-26/te_17_11
    [7885, 59], // core_econ/2019-03-07/te_3_2_time
    [7886, 59], // core_econ/2019-01-26/te_16_12_wage
    [7887, 59], // core_econ/2020-07-02/figure_17_1c_2
    [7888, 59], // core_econ/2019-03-07/te_3_2_gdp
    [7889, 59], // core_econ/2020-07-02/figure_17_1b_2
    [7890, 59], // core_econ/2020-08-03/figure_19_4_updated
    [7891, 59], // core_econ/2019-01-26/te_16_18
    [7892, 59], // core_econ/2020-07-29/owid_17_8_rir
    [7893, 59], // core_econ/2020-08-03/figure_19_3_updated
    [7894, 59], // core_econ/2020-07-17/te_19_30b_2
    [7895, 59], // core_econ/2019-01-26/te_16_14
    [7896, 59], // core_econ/2019-07-10/te_19_30a_1
    [7897, 59], // core_econ/2020-08-03/te_22_2
    [7898, 59], // core_econ/2019-03-01/figure_15_20_inflation
    [7899, 59], // core_econ/2019-03-01/te_13_19a_consumption
    [7900, 59], // core_econ/2020-07-29/figure_17_28_budget_balance
    [7901, 59], // core_econ/2018-11-17/te_16_12
    [7902, 59], // core_econ/2020-07-29/te_17_16_unemployment
    [7903, 59], // core_econ/2020-07-29/te_18_8
    [7904, 59], // core_econ/2018-08-29/figure1_10
    [7905, 59], // core_econ/2018-09-08/figure1_3b
    [7906, 59], // core_econ/2019-01-25/te_13_9b
    [7907, 59], // core_econ/2019-01-05/figure_18_1
    [7908, 59], // core_econ/2019-11-22/te_1_1
    [7909, 59], // core_econ/2020-08-04/te_20_1
    [7910, 59], // core_econ/2019-03-06/te_21_3_year
    [7911, 59], // core_econ/2018-09-15/figure_2_20
    [7912, 59], // core_econ/2019-02-03/figure_20_22
    [7913, 59], // core_econ/2019-01-02/te_1_11
    [7914, 59], // core_econ/2019-03-06/figure_22_17_gini
    [7915, 59], // core_econ/2019-01-06/te_19_5
    [7916, 59], // core_econ/2020-07-08/tesa_1_4
    [7917, 59], // core_econ/2018-09-27/_13_1b
    [7918, 59], // core_econ/2020-07-28/te_14_1_gdp
    [7919, 59], // core_econ/2019-03-01/te_13_19b_capital
    [7920, 59], // core_econ/2019-03-06/te_20_25b_env
    [7921, 59], // core_econ/2020-07-08/tesa_14_15
    [7922, 59], // core_econ/2019-03-01/te_15_1_rulingparty
    [7923, 59], // core_econ/2019-03-01/te_13_19a_gdp
    [7924, 59], // core_econ/2019-01-07/figure_19_11
    [7925, 59], // core_econ/2020-07-28/te_16_1
    [7926, 59], // core_econ/2020-07-24/te_15_6
    [7927, 59], // core_econ/2019-03-01/te_15_1_inflation
    [7928, 59], // core_econ/2019-03-01/te_13_19b_consumption
    [7929, 59], // core_econ/2019-01-25/te_13_21
    [7930, 59], // core_econ/2020-07-02/figure_17_1a_2
    [7931, 59], // core_econ/2020-07-29/figure_17_8_nominal_ir
    [7932, 59], // core_econ/2019-03-01/te_13_19a_capital
    [7933, 59], // core_econ/2018-09-15/figure_2_11
    [7934, 59], // core_econ/2018-09-20/te_5_16
    [7935, 59], // core_econ/2019-01-25/te_15_13
    [7936, 59], // core_econ/2019-02-03/te_20_19b
    [7937, 59], // core_econ/2020-06-25/figure_7_21
    [7938, 59], // core_econ/2019-01-05/te_18_12
    [7939, 59], // core_econ/2019-03-01/te_13_19a_2_gdp
    [7940, 59], // core_econ/2020-10-06/figure_15_6_united_states_decades
    [7941, 59], // core_econ/2019-03-01/te_13_19b_gdp
    [7942, 59], // core_econ/2020-07-28/figure_16_3
    [7943, 59], // core_econ/2020-07-02/figure_17_1a
    [7944, 59], // core_econ/2020-08-03/figure_17_17_updated
    [7945, 59], // core_econ/2020-07-02/figure_17_1b
    [7946, 59], // core_econ/2019-01-21/te_3_1
    [7947, 59], // core_econ/2019-01-07/figure_19_9
    [7948, 59], // core_econ/2018-08-29/figure1_7
    [7949, 59], // core_econ/2020-07-28/te_13_20c
    [7950, 59], // core_econ/2020-07-17/te_13_4
    [7951, 72], // itopf/2026-05-06/oil_spills
    [7952, 79], // washu/2026-04-22/pm25_air_pollution
    [7953, 79], // aqli/2026-03-30/air_quality_life_index
    [7956, 58], // climate/2026-05-13/sea_ice_extent_by_year
    [7957, 58], // climate/2026-05-13/sea_ice_anomalies_by_month
    [7958, 58], // climate/2026-05-13/sea_ice_extent_by_decade
    [7959, 58], // climate/2026-05-13/climate_change_impacts_annual
    [7960, 58], // climate/2026-05-13/climate_change_impacts_monthly
    [7961, 58], // war/2026-05-13/status_of_world_nuclear_forces
    [7962, 58], // war/2026-05-13/nuclear_weapons_treaties_country_counts
    [7963, 58], // war/2026-05-13/nuclear_weapons_treaties
    [7964, 58], // war/2026-05-13/nuclear_weapons_inventories
    [7965, 58], // war/2026-05-13/nuclear_weapons_tests
    [7966, 52], // food/2026-05-06/clark_et_al_2022
    [7967, 58], // rff/2026-05-18/emissions_weighted_carbon_price
    [7968, 58], // rff/2026-05-18/world_carbon_pricing
    [7970, 62], // lgbt_rights/2026-05-11/lgbti_national_policy_dataset
    [7971, 62], // lgbt_rights/2026-05-14/equaldex
    [7972, 52], // health/2026-06-01/deaths_karlinsky
    [7973, 79], // who/2026-03-17/guinea_worm
    [7974, 62], // pew/2026-06-03/same_sex_marriage
    [7975, 59], // who/2026-05-22/gho
    [7976, 79], // iwc/2026-05-29/whaling_total_catches
    [7977, 79], // biodiversity/2026-05-29/long_run_whaling
    [7978, 52], // hyde/2026-06-08/all_indicators
    [7979, 46], // artificial_intelligence/2026-06-08/nvidia_revenue
    [7980, 58], // rff/2026-06-10/emissions_weighted_carbon_price
    [7981, 58], // rff/2026-06-10/world_carbon_pricing
    [7982, 58], // energy/2025-11-10/ireland_metered_consumption
    [7983, 58], // energy/2026-04-27/energy_ai
    [7984, 58], // animal_welfare/2026-06-11/eggs_and_hens_statistics
    [7985, 52], // war/2026-06-10/ucdp
    [7986, 52], // war/2026-06-10/ucdp_prio
    [7987, 62], // imf/2026-06-12/public_finances_modern_history
    [7988, 62], // lis/2026-06-12/luxembourg_income_study
    [7989, 72], // artificial_intelligence/2026-06-12/ai_diffusion_msft
    [7990, 62], // lgbt_rights/2026-06-15/criminalization_mignot
    [7991, 79], // iwc/2026-06-07/iwc_members
    [7992, 72], // unodc/2026-06-12/homicide
    [7993, 14], // iea/2026-06-18/ev_charging_points
    [7994, 58], // faostat/2026-05-22/additional_variables
    [7995, 58], // climate/2026-06-19/yearly_burned_area
    [7996, 58], // climate/2026-06-19/nasa_ozone_hole
    [7997, 58], // climate/2026-06-19/sea_ice_extent_by_year
    [7998, 58], // climate/2026-06-19/sea_ice_extent_by_decade
    [7999, 58], // climate/2026-06-19/sea_ice_anomalies_by_month
    [8000, 58], // climate/2026-06-19/sst
    [8001, 58], // climate/2026-06-19/sst_by_month
    [8002, 58], // climate/2026-06-19/climate_change_impacts_monthly
    [8003, 58], // climate/2026-06-19/climate_change_impacts_annual
    [8004, 58], // climate/2026-06-19/total_precipitation_annual
    [8005, 58], // climate/2026-06-19/wildfires_by_week
    [8006, 58], // climate/2026-06-19/wildfires_by_year
    [8007, 58], // climate/2026-06-19/weekly_wildfires
    [8008, 58], // climate/2026-06-19/surface_global_monthly_anomaly_all_countries
    [8009, 58], // climate/2026-06-19/surface_temperature_monthly
    [8010, 58], // climate/2026-06-19/surface_temperature_annual_average
    [8011, 58], // climate/2026-06-19/surface_country_level_monthly_anomaly
    [8012, 58], // climate/2026-06-19/surface_temperature_anomalies
    [8013, 58], // climate/2026-06-19/surface_temperature
    [8014, 58], // climate/2026-06-19/wildfires_by_week_average
    [8015, 72], // unesco/2026-05-12/education_sdgs
    [8016, 72], // unesco/2026-05-12/education_opri
    [8017, 79], // un/2026-06-09/igme
    [8018, 79], // un/2026-06-09/long_run_child_mortality
    [8019, 46], // literacy/2026-05-12/historic_literacy_omm
    [8020, 62], // wb/2026-06-26/world_bank_pip
    [8021, 58], // emissions/2026-06-15/emissions_by_human_activity
    [8022, 58], // emissions/2026-06-15/emissions_by_human_activity_including_gross_lulucf
    [8023, 58], // emissions/2026-06-15/emissions_by_human_activity_splitting_electricity
    [8024, 58], // emissions/2026-06-15/emissions_by_human_activity_including_gross_lulucf_splitting_electricity
    [8028, 58], // animal_welfare/2026-07-01/fur_laws
    [8029, 79], // neglected_tropical_diseases/2026-06-25/funding
    [8030, 79], // neglected_tropical_diseases/2026-06-25/schistosomiasis
    [8031, 79], // neglected_tropical_diseases/2026-06-25/lymphatic_filariasis
    [8032, 79], // neglected_tropical_diseases/2026-06-25/soil_transmitted_helminthiases
    [8033, 62], // wid/2026-06-18/world_inequality_database
    [8034, 62], // oecd/2026-07-07/health_expenditure
    [8035, 58], // agriculture/2024-06-07/employment_in_fisheries_and_aquaculture
    [8036, 62], // wb/2026-07-01/income_groups
    [8037, 58], // agriculture/2026-07-03/population_fed_by_synthetic_nitrogen
    [8038, 58], // agriculture/2026-07-03/cropland_projections
    [8039, 58], // agriculture/2026-07-03/meat_projections
    [8040, 58], // climate/2026-07-10/yearly_burned_area
    [8041, 58], // climate/2026-07-10/sea_ice_extent_by_year
    [8042, 58], // climate/2026-07-10/sea_ice_extent_by_decade
    [8043, 58], // climate/2026-07-10/sea_ice_anomalies_by_month
    [8044, 58], // climate/2026-07-10/sst
    [8045, 58], // climate/2026-07-10/sst_by_month
    [8046, 58], // climate/2026-07-10/nasa_ozone_hole
    [8047, 58], // climate/2026-07-10/climate_change_impacts_monthly
    [8048, 58], // climate/2026-07-10/climate_change_impacts_annual
    [8049, 58], // climate/2026-07-10/wildfires_by_week
    [8050, 58], // climate/2026-07-10/weekly_wildfires
    [8051, 58], // climate/2026-07-10/wildfires_by_year
    [8052, 58], // climate/2026-07-10/wildfires_by_week_average
    [8053, 58], // climate/2026-07-10/total_precipitation_annual
    [8054, 58], // climate/2026-07-10/surface_temperature_annual_average
    [8055, 58], // climate/2026-07-10/surface_temperature_anomalies
    [8056, 58], // climate/2026-07-10/surface_global_monthly_anomaly_all_countries
    [8057, 58], // climate/2026-07-10/surface_temperature
    [8058, 58], // climate/2026-07-10/surface_country_level_monthly_anomaly
    [8059, 58], // climate/2026-07-10/surface_temperature_monthly
    [8060, 58], // agriculture/2026-07-08/livestock_counts
    [8061, 79], // antibiotics/2026-06-30/testing_coverage
    [8062, 79], // antibiotics/2026-06-30/who_glass_by_antibiotic
    [8063, 79], // antibiotics/2026-06-30/antimicrobial_usage
    [8064, 58], // un/2026-07-10/energy_balances
    [8065, 62], // growth/2026-07-02/structural_transformation_omm
    [8066, 62], // wb/2026-07-14/worldwide_bureaucracy_indicators
    [8067, 62], // gallup/2026-07-15/ai_indicator
    [8068, 62], // artificial_intelligence/2026-07-15/robotaxis
    [8069, 79], // wash/2026-07-02/bathing_water
    [8070, 79], // clio_infra/2026-07-16/clio_infra__human_capital
    [8071, 59], // worldbank_wdi/2026-07-14/wdi
    [8072, 14], // iea/2026-07-20/share_of_households_with_air_conditioning
    [8073, 62], // us_census_bureau/2026-07-20/datacenter_construction
    [8074, 58], // emissions/2026-07-13/net_zero_tracker
    [8075, 62], // cow/2026-07-22/national_material_capabilities
    [8076, 62], // harvard/2026-07-22/global_military_spending_dataset
    [8077, 58], // climate/2026-07-27/weekly_wildfires
    [8078, 58], // climate/2026-07-27/wildfires_by_year
    [8079, 58], // climate/2026-07-27/wildfires_by_week
    [8080, 58], // climate/2026-07-27/wildfires_by_week_average
    [8081, 81], // economics/2026-07-28/wealth_uk
    [8082, 81], // economics/2026-07-28/saez_zucman_wealth_shares
    [8083, 62], // oecd/2026-07-27/official_development_assistance
    [8084, 81], // economics/2026-07-28/wealth_france
    [8085, 62], // worldbank_wdi/2026-07-27/wdi
    [8086, 62], // growth/2026-07-29/gdp_historical
    [8087, 58], // climate/2026-08-01/weekly_wildfires
    [8088, 58], // climate/2026-08-01/wildfires_by_year
    [8089, 58], // climate/2026-08-01/wildfires_by_week
    [8090, 58], // climate/2026-08-01/wildfires_by_week_average
    [8091, 81], // child_labor/2026-08-03/child_work_incidence_italy
    [8092, 81], // child_labor/2026-08-03/child_work_incidence_us
    [8093, 58], // energy_institute/2026-06-30/statistical_review_of_world_energy
    [8094, 58], // energy/2026-06-30/fossil_fuels
    [8095, 58], // energy/2026-06-30/energy_mix
    [8096, 58], // energy/2026-06-30/electricity_mix
    [8097, 58], // energy/2026-06-30/global_historical_electricity_scaling
    [8098, 58], // energy/2026-06-30/energy_ai
    [8099, 58], // energy/2026-06-30/carbon_intensity_of_energy
    [8100, 58], // climate/2026-08-07/weekly_wildfires
    [8101, 58], // climate/2026-08-07/wildfires_by_year
    [8102, 58], // climate/2026-08-07/wildfires_by_week
    [8103, 58], // climate/2026-08-07/wildfires_by_week_average
    [8104, 58], // climate/2026-08-14/weekly_wildfires
    [8105, 58], // climate/2026-08-14/wildfires_by_year
    [8106, 58], // climate/2026-08-14/wildfires_by_week
    [8107, 58], // climate/2026-08-14/wildfires_by_week_average
    [8108, 58], // fao/2026-08-07/water_withdrawals
    [8109, 46], // us_census_bureau/2026-08-18/datacenter_construction
    [8110, 79], // who/2026-08-18/cholera_cases_and_deaths
    [8111, 58], // climate/2026-08-21/nasa_ozone_hole
    [8112, 58], // climate/2026-08-21/yearly_burned_area
    [8113, 58], // climate/2026-08-21/sst_by_month
    [8114, 58], // climate/2026-08-21/sst
    [8115, 58], // climate/2026-08-21/sea_ice_extent_by_year
    [8116, 58], // climate/2026-08-21/sea_ice_extent_by_decade
    [8117, 58], // climate/2026-08-21/sea_ice_anomalies_by_month
    [8118, 58], // climate/2026-08-21/climate_change_impacts_annual
    [8119, 58], // climate/2026-08-21/climate_change_impacts_monthly
    [8120, 58], // climate/2026-08-21/wildfires_by_year
    [8121, 58], // climate/2026-08-21/wildfires_by_week
    [8122, 58], // climate/2026-08-21/weekly_wildfires
    [8123, 58], // climate/2026-08-21/wildfires_by_week_average
    [8124, 58], // climate/2026-08-21/total_precipitation_annual
    [8125, 58], // climate/2026-08-21/surface_global_monthly_anomaly_all_countries
    [8126, 58], // climate/2026-08-21/surface_country_level_monthly_anomaly
    [8127, 58], // climate/2026-08-21/surface_temperature_monthly
    [8128, 58], // climate/2026-08-21/surface_temperature_annual_average
    [8129, 58], // climate/2026-08-21/surface_temperature
    [8130, 58], // climate/2026-08-21/surface_temperature_anomalies
    [8131, 62], // artificial_intelligence/2026-08-20/robotaxis
    [8132, 59], // un/2026-07-31/un_sdg
    [8133, 62], // oecd/2026-08-27/health_expenditure
    [8134, 62], // health_expenditure/2026-08-27/health_expenditure_omm
    [8135, 58], // climate/2026-08-28/weekly_wildfires
    [8136, 58], // climate/2026-08-28/wildfires_by_year
    [8137, 58], // climate/2026-08-28/wildfires_by_week
    [8138, 58], // climate/2026-08-28/wildfires_by_week_average
    [8139, 58], // irena/2026-07-28/renewable_power_generation_costs
    [8140, 58], // irena/2026-07-28/renewable_energy_patents
    [8141, 58], // irena/2026-07-28/renewable_capacity_by_technology
    [8142, 58], // irena/2026-07-28/renewable_capacity
    [8143, 58], // energy/2026-07-28/photovoltaic_cost_and_capacity
    [8144, 46], // migration/2026-07-22/us_foreign_born_population
    [8145, 46], // migration/2026-07-22/us_lawful_permanent_residents
    [8146, 58], // animal_welfare/2026-09-01/chick_culling_laws
    [8147, 62], // artificial_intelligence/2026-09-02/nvidia_revenue
    [8148, 52], // health/2026-09-02/eurostat_cancer
    [8149, 62], // oecd/2026-08-14/time_use
    [8150, 52], // artificial_intelligence/2026-09-07/frontiermath
    [8151, 52], // cancer/2026-09-02/gco_cancer_survival
    [8152, 58], // climate/2026-09-11/sea_ice_extent_by_year
    [8153, 58], // climate/2026-09-11/sea_ice_anomalies_by_month
    [8154, 58], // climate/2026-09-11/sea_ice_extent_by_decade
    [8155, 58], // climate/2026-09-11/yearly_burned_area
    [8156, 58], // climate/2026-09-11/sst_by_month
    [8157, 58], // climate/2026-09-11/sst
    [8158, 58], // climate/2026-09-11/nasa_ozone_hole
    [8159, 58], // climate/2026-09-11/climate_change_impacts_annual
    [8160, 58], // climate/2026-09-11/climate_change_impacts_monthly
    [8161, 58], // climate/2026-09-11/weekly_wildfires
    [8162, 58], // climate/2026-09-11/wildfires_by_year
    [8163, 58], // climate/2026-09-11/wildfires_by_week
    [8164, 58], // climate/2026-09-11/wildfires_by_week_average
    [8165, 58], // climate/2026-09-11/total_precipitation_annual
    [8166, 58], // climate/2026-09-11/surface_global_monthly_anomaly_all_countries
    [8167, 58], // climate/2026-09-11/surface_country_level_monthly_anomaly
    [8168, 58], // climate/2026-09-11/surface_temperature_monthly
    [8169, 58], // climate/2026-09-11/surface_temperature
    [8170, 58], // climate/2026-09-11/surface_temperature_annual_average
    [8171, 58], // climate/2026-09-11/surface_temperature_anomalies
    [8172, 62], // lis/2026-09-18/luxembourg_income_study
    [8173, 58], // climate/2026-09-18/weekly_wildfires
    [8174, 58], // climate/2026-09-18/wildfires_by_year
    [8175, 58], // climate/2026-09-18/wildfires_by_week
    [8176, 58], // climate/2026-09-18/wildfires_by_week_average
    [8177, 58], // climate/2026-09-25/weekly_wildfires
    [8178, 58], // climate/2026-09-25/wildfires_by_year
    [8179, 58], // climate/2026-09-25/wildfires_by_week
    [8180, 58], // climate/2026-09-25/wildfires_by_week_average
    [8181, 58], // climate/2026-09-28/wildfires_by_year
    [8182, 58], // climate/2026-09-28/weekly_wildfires
    [8183, 58], // climate/2026-09-28/wildfires_by_week
    [8184, 58], // climate/2026-09-28/wildfires_by_week_average
    [8185, 62], // wb/2026-09-22/poverty_projections
    [8186, 62], // wb/2026-09-22/world_bank_pip
    [8187, 62], // us_census_bureau/2026-10-02/datacenter_construction
    [8188, 79], // health/2026-10-05/maternal_tetanus
    [8189, 14], // biodiversity/2026-09-30/living_planet_index_completeness
    [8190, 14], // biodiversity/2026-09-30/living_planet_index
    [8191, 14], // biodiversity/2026-09-30/living_planet_index_share
    [8192, 46], // oecd/2026-10-09/family_database
    [8193, 79], // who/2026-10-07/polio_vaccine_schedule
    [8194, 79], // who/2026-10-07/vaccination_introductions
    [8195, 79], // eurostat/2026-07-29/eu_wild_bird_populations
    [8196, 52], // who/2026-10-02/icd_codes
    [8197, 52], // missing_data/2026-10-02/who_md_suicides
    [8198, 58], // climate/2026-10-12/yearly_burned_area
    [8199, 58], // climate/2026-10-12/sea_ice_anomalies_by_month
    [8200, 58], // climate/2026-10-12/sea_ice_extent_by_decade
    [8201, 58], // climate/2026-10-12/sea_ice_extent_by_year
    [8202, 58], // climate/2026-10-12/nasa_ozone_hole
    [8203, 58], // climate/2026-10-12/sst
    [8204, 58], // climate/2026-10-12/sst_by_month
    [8205, 58], // climate/2026-10-12/climate_change_impacts_annual
    [8206, 58], // climate/2026-10-12/climate_change_impacts_monthly
    [8207, 58], // climate/2026-10-12/weekly_wildfires
    [8208, 58], // climate/2026-10-12/wildfires_by_week
    [8209, 58], // climate/2026-10-12/wildfires_by_year
    [8210, 58], // climate/2026-10-12/wildfires_by_week_average
    [8211, 58], // climate/2026-10-12/total_precipitation_annual
    [8212, 58], // climate/2026-10-12/surface_temperature_annual_average
    [8213, 58], // climate/2026-10-12/surface_temperature
    [8214, 58], // climate/2026-10-12/surface_country_level_monthly_anomaly
    [8215, 58], // climate/2026-10-12/surface_global_monthly_anomaly_all_countries
    [8216, 58], // climate/2026-10-12/surface_temperature_monthly
    [8217, 58], // climate/2026-10-12/surface_temperature_anomalies
    [8218, 79], // who/2026-10-05/hpv_vaccination_coverage
    [8219, 79], // who/2026-10-05/vaccination_coverage
    [8220, 52], // cardiovascular_diseases/2026-10-13/deaths_from_cardiovascular_diseases_vs_other
    [8221, 52], // maternal_mortality/2026-10-13/maternal_mortality
    [8222, 52], // who/2026-10-13/mortality_database
    [8223, 62], // oecd/2026-10-07/climate_related_official_development_assistance
    [8224, 52], // health/2026-10-13/diphtheria_deaths
    [8225, 52], // health/2026-10-13/pertussis_deaths
    [8226, 52], // health/2026-10-13/measles_deaths_long_run
    [8227, 52], // missing_data/2026-10-14/who_md_suicides
    [8228, 46], // un/2026-10-15/married_women
    [8229, 52], // homicide/2026-10-15/homicide_long_run_omm
    [8230, 46], // artificial_intelligence/2026-10-19/stackoverflow_ai_usage
    [8231, 62], // gallup/2026-10-20/ai_indicator
    [8232, 62], // imf/2026-10-20/world_economic_outlook
    [8233, 58], // emdat/2026-10-21/natural_disasters_global_by_deaths
    [8234, 58], // emdat/2026-10-21/natural_disasters_impact
    [8235, 58], // emdat/2026-10-21/natural_disasters_global_by_type
    [8236, 58], // emdat/2026-10-21/natural_disasters
    [8237, 52], // hmd/2026-10-22/hfd
    [8238, 46], // ons/2026-10-23/marriages
    [8239, 62], // trade/2026-10-22/wto_trade_growth
    [8240, 62], // imf/2026-10-05/trade
    [8241, 46], // sea_around_us/2026-10-24/fish_catch
    [8242, 79], // idmc/2026-10-27/internal_displacement
    [8243, 58], // energy/2026-10-23/photovoltaic_cost_and_capacity
    [8244, 79], // un/2026-10-27/refugee_data
    [8245, 62], // lgbt_rights/2026-07-15/lgbti_national_policy_dataset
    [8246, 46], // migration/2026-08-03/uk_migration
    [8247, 62], // ophi/2026-11-04/multidimensional_poverty_index
    [8248, 54], // language/2026-09-24/ethnologue
    [8249, 46], // wb/2026-11-06/gender_statistics
    [8250, 46], // wb/2026-11-06/gender_statistics_country_counts
    [8251, 58], // gcp/2026-11-10/global_carbon_budget
    [8252, 58], // energy/2026-11-10/carbon_intensity_of_energy
    [8253, 58], // emissions/2026-11-10/gdp_and_co2_decoupling
    [8254, 58], // minerals/2026-11-09/global_mine_production_by_mineral
    [8255, 58], // minerals/2026-11-09/minerals
    [8256, 58], // climate/2026-11-11/sst
    [8257, 58], // climate/2026-11-11/sst_by_month
    [8258, 58], // climate/2026-11-11/sea_ice_extent_by_decade
    [8259, 58], // climate/2026-11-11/yearly_burned_area
    [8260, 58], // climate/2026-11-11/sea_ice_extent_by_year
    [8261, 58], // climate/2026-11-11/nasa_ozone_hole
    [8262, 58], // climate/2026-11-11/sea_ice_anomalies_by_month
    [8263, 58], // climate/2026-11-11/climate_change_impacts_monthly
    [8264, 58], // climate/2026-11-11/climate_change_impacts_annual
    [8265, 58], // climate/2026-11-11/wildfires_by_year
    [8266, 58], // climate/2026-11-11/weekly_wildfires
    [8267, 58], // climate/2026-11-11/wildfires_by_week
    [8268, 58], // climate/2026-11-11/wildfires_by_week_average
    [8269, 58], // climate/2026-11-11/total_precipitation_annual
    [8270, 58], // climate/2026-11-11/surface_global_monthly_anomaly_all_countries
    [8271, 58], // climate/2026-11-11/surface_temperature
    [8272, 58], // climate/2026-11-11/surface_temperature_monthly
    [8273, 58], // climate/2026-11-11/surface_temperature_anomalies
    [8274, 58], // climate/2026-11-11/surface_temperature_annual_average
    [8275, 58], // climate/2026-11-11/surface_country_level_monthly_anomaly
    [8276, 46], // cdc/2026-11-12/us_causes_of_death_since_1900
    [8277, 54], // health/2026-11-06/polio_cases
    [8278, 54], // health/2026-11-06/polio_deaths
    [8279, 58], // food/2026-11-12/global_hunger_index
    [8280, 79], // oecd/2026-10-28/pisa
    [8281, 62], // democracy/2026-10-23/eiu
    [8282, 62], // artificial_intelligence/2026-11-20/robotaxis
    [8283, 58], // animal_welfare/2026-09-14/chickens_killed_for_eggs
    [8284, 58], // faostat/2026-11-23/faostat_rp
    [8285, 58], // faostat/2026-11-23/faostat_lc
    [8286, 58], // faostat/2026-11-23/faostat_rfn
    [8287, 58], // faostat/2026-11-23/faostat_fs
    [8288, 58], // faostat/2026-11-23/faostat_rl
    [8289, 58], // faostat/2026-11-23/faostat_sdgb
    [8290, 58], // faostat/2026-11-23/faostat_qv
    [8291, 58], // faostat/2026-11-23/faostat_qi
    [8292, 58], // faostat/2026-11-23/faostat_qcl
    [8293, 58], // animal_welfare/2026-11-23/land_animals_killed_for_food
    [8294, 58], // agriculture/2026-11-23/livestock_counts
    [8295, 58], // animal_welfare/2026-11-23/animals_used_for_food
    [8296, 58], // agriculture/2026-11-23/long_term_crop_yields
    [8297, 58], // agriculture/2026-11-23/attainable_yields
    [8298, 58], // faostat/2026-11-23/faostat_fbsc
    [8299, 58], // agriculture/2026-11-23/meat_projections
    [8300, 58], // agriculture/2026-11-23/daily_calories_per_person
    [8301, 58], // agriculture/2026-11-23/decoupling_food_production_and_land_use
    [8302, 58], // agriculture/2026-11-23/long_term_food_and_agriculture_trends
    [8303, 58], // agriculture/2026-11-23/decoupling_food_supply_and_land_use
    [8304, 58], // faostat/2026-11-23/additional_variables
    [8305, 58], // animal_welfare/2026-11-24/number_of_wild_fish_killed_for_food
    [8306, 46], // demography/2026-11-27/births_fertility_national_vs_un
    [8307, 62], // technology/2026-12-01/top500_supercomputers
    [8308, 62], // artificial_intelligence/2026-12-01/nvidia_revenue
    [8309, 62], // oecd/2026-11-24/homelessness
    [8310, 46], // un/2026-12-05/plastic_waste_trade
    [8311, 52], // un/2026-12-07/undp_hdr
    [8312, 46], // cybersecurity/2026-12-08/known_exploited_vulnerabilities
    [8313, 46], // cybersecurity/2026-12-08/us_health_data_breaches
    [8314, 46], // cybersecurity/2026-12-08/microsoft_security_vulnerabilities
    [8315, 46], // cybersecurity/2026-12-08/uk_data_security_incidents
    [8316, 46], // cybersecurity/2026-12-08/cve_records
    [8317, 46], // cybersecurity/2026-12-08/malicious_npm_packages
]

// [chart id, user id, lastEditedAt (UTC)]
export const CHART_EDITORS: [number, number, string][] = [
    [64, 52, "2026-12-03 23:08:17"], // life-expectancy
    [207, 52, "2026-12-03 23:08:20"], // total-healthcare-expenditure-gdp
    [226, 52, "2026-12-02 15:47:45"], // children-born-per-woman
    [540, 52, "2026-12-03 23:08:15"], // death-rate-by-source-from-indoor-air-pollution
    [660, 52, "2026-12-03 23:08:22"], // maternal-mortality
    [703, 52, "2026-12-03 23:08:20"], // share-of-children-younger-than-5-who-suffer-from-stunting
    [712, 52, "2026-12-03 23:08:22"], // child-mortality-igme
    [762, 52, "2026-12-03 23:08:19"], // number-of-maternal-deaths
    [952, 52, "2026-12-03 23:08:12"], // child-mortality-around-the-world
    [1126, 52, "2026-12-03 23:08:23"], // the-number-of-reported-paralytic-polio-cases
    [1201, 52, "2026-12-03 23:08:23"], // reported-paralytic-polio-cases-per-1-million-people
    [1364, 52, "2026-10-23 12:58:34"], // fertility-rate-vs-mean-years-of-schooling
    [1714, 52, "2026-12-03 23:08:14"], // cancer-death-rates
    [1798, 52, "2026-12-03 23:08:12"], // crude-death-rate-the-share-of-the-population-that-dies-per-year
    [2016, 52, "2026-12-03 23:08:14"], // natural-disaster-deaths-ihme
    [2064, 52, "2026-12-03 23:08:16"], // number-of-reported-guinea-worm-dracunculiasis-cases
    [2657, 52, "2026-12-03 23:08:20"], // incidence-of-tuberculosis-sdgs
    [2926, 52, "2026-12-03 23:08:17"], // the-incidence-of-malaria-per-1000-population
    [3340, 52, "2026-12-03 23:08:15"], // trachoma-prevalence-age-standardized-ihme
    [3795, 52, "2026-12-03 23:08:15"], // prevalence-of-lymphatic-filariasis
    [3814, 52, "2026-12-03 23:08:16"], // prevalence-of-onchocerciasis
    [5018, 52, "2026-12-03 23:08:16"], // dengue-incidence
    [5483, 58, "2026-01-09 08:59:56"], // near-earth-asteroids-discovered-over-time
    [5698, 52, "2026-12-03 23:08:21"], // excess-deaths-cumulative-economist-who
    [5847, 58, "2026-01-09 08:59:57"], // low-earth-orbits-objects
    [5848, 58, "2026-01-09 08:59:58"], // space-objects-by-orbit
    [5854, 58, "2026-01-09 08:59:58"], // cumulative-exoplanets-by-method
    [5981, 52, "2026-12-03 23:08:19"], // number-of-reported-yaws-cases
    [6004, 52, "2026-12-03 23:08:12"], // number-of-child-deaths-unwpp
    [6042, 52, "2026-12-03 23:08:19"], // death-rate-from-malaria
    [6098, 52, "2026-12-03 23:08:13"], // deaths-from-drowning
    [6099, 52, "2026-12-03 23:08:14"], // number-of-deaths-gbd
    [6107, 52, "2026-12-03 23:08:13"], // death-rate-from-natural-disasters-gbd
    [7067, 52, "2026-12-03 23:08:11"], // cancer-death-rate-who-mdb
    [7118, 46, "2026-11-26 14:33:41"], // banning-of-chick-culling
    [7132, 52, "2026-12-08 12:48:11"], // gender-development-index
    [7176, 52, "2026-12-08 12:48:12"], // quality-vs-quantity-of-schooling
    [7205, 52, "2026-12-03 23:08:14"], // dengue-fever-deaths
    [7342, 52, "2026-12-03 23:08:18"], // reported-cases-of-leprosy
    [7348, 52, "2026-12-03 23:08:18"], // reported-rabies-deaths
    [7375, 52, "2026-12-03 23:08:20"], // reported-cases-of-human-african-trypanosomiasis-t-b-gambiense
    [7376, 52, "2026-12-03 23:08:18"], // reported-cases-of-acute-african-trypanosomiasis
    [8148, 52, "2026-12-08 12:48:12"], // exponential-growth-of-computation-in-the-training-of-notable-ai-systems
    [9020, 46, "2026-11-26 18:34:11"], // ai-frontiermath-over-time
    [9283, 62, "2026-10-14 11:30:04"], // climate-related-foreign-aid-received
    [9285, 62, "2026-10-14 11:30:06"], // climate-related-foreign-aid-given-by-sector
    [9286, 62, "2026-10-14 11:30:06"], // climate-related-foreign-aid-received-per-capita
    [9293, 62, "2026-11-13 11:54:56"], // child-labor-by-age-and-hazardous-work
    [9294, 46, "2026-11-27 08:58:59"], // births-fertility-national-vs-un-coverage
]

// [multi-dim id, user id, updatedAt (UTC), editor it replaces]
export const MULTI_DIM_EDITORS: [number, number, string, number][] = [
    [6671, 58, "2026-11-18 14:56:58", 59], // gini-coefficient-wb
    [6672, 58, "2026-11-18 14:56:58", 59], // palma-ratio-wb
    [14300, 51, "2026-12-08 16:47:43", 74], // democracy
    [14313, 52, "2026-12-08 12:48:14", 74], // notable-ai-models
]

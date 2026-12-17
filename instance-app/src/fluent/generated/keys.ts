import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    'acl-run-create': {
                        table: 'sys_security_acl'
                        id: '2cb1a4f7fe8045188a0a7f048002ba4d'
                    }
                    'acl-run-delete': {
                        table: 'sys_security_acl'
                        id: 'e921a10c0cd04704b3b0f82cbc567f3c'
                    }
                    'acl-run-read': {
                        table: 'sys_security_acl'
                        id: '18d0e1cd3e514fc0a4a754b33e1a5111'
                    }
                    'acl-run-token-read': {
                        table: 'sys_security_acl'
                        id: 'abc68b05f0974d488c671f36c388e7e1'
                    }
                    'acl-run-write': {
                        table: 'sys_security_acl'
                        id: 'b2adffc6844d48588cb385fb9d1e1897'
                    }
                    'app-menu-recap': {
                        table: 'sys_app_application'
                        id: 'dc8a934180464709883ea8890494a89b'
                    }
                    'app-module-recap': {
                        table: 'sys_app_module'
                        id: 'e9ee3831973b4ca2b45eee2c8ff3edfb'
                    }
                    'app-r10.css': {
                        table: 'sys_ux_theme_asset'
                        id: '21469113dd464987a6a054ac88221bb7'
                        deleted: true
                    }
                    'app-r11.css': {
                        table: 'sys_ux_theme_asset'
                        id: '7c02fa33d6c44a3c8d55362bc5cf8ae2'
                        deleted: true
                    }
                    'app-r12.css': {
                        table: 'sys_ux_theme_asset'
                        id: '1108a12d038c4ff1b64075259542df51'
                        deleted: true
                    }
                    'app-r13.css': {
                        table: 'sys_ux_theme_asset'
                        id: '8dc05aa33e7d49c099b9aa9561f2b74c'
                        deleted: true
                    }
                    'app-r14.css': {
                        table: 'sys_ux_theme_asset'
                        id: '9ee315055a564aeba903051c9584ca56'
                    }
                    'app-r2.css': {
                        table: 'sys_ux_theme_asset'
                        id: '5ec55a91e60c45bc9593ed0edddc9df7'
                        deleted: true
                    }
                    'app-r3.css': {
                        table: 'sys_ux_theme_asset'
                        id: '32b761b5df364e46906afd27eb663121'
                        deleted: true
                    }
                    'app-r4.css': {
                        table: 'sys_ux_theme_asset'
                        id: 'f5120845062c4710bd340b5aff39a8fa'
                        deleted: true
                    }
                    'app-r5.css': {
                        table: 'sys_ux_theme_asset'
                        id: 'd904e935746d456d8f734a7093f786a9'
                        deleted: true
                    }
                    'app-r6.css': {
                        table: 'sys_ux_theme_asset'
                        id: '05d10cb026da4e4c8384e7ecabc2359d'
                        deleted: true
                    }
                    'app-r7.css': {
                        table: 'sys_ux_theme_asset'
                        id: '0e61e4c0ea84480bbe1434c5f5562ed7'
                        deleted: true
                    }
                    'app-r8.css': {
                        table: 'sys_ux_theme_asset'
                        id: 'b2af2de0698c4654b19fd82e7dd3a510'
                        deleted: true
                    }
                    'app-r9.css': {
                        table: 'sys_ux_theme_asset'
                        id: 'da9a73b626b74f22ba76ffc96e1f75ad'
                        deleted: true
                    }
                    'app.css': {
                        table: 'sys_ux_theme_asset'
                        id: '87e42cb38ced4be2aa6b013ac1bac002'
                        deleted: true
                    }
                    bom_json: {
                        table: 'sys_module'
                        id: '36e0a4ac21fe4be0b7aa9e49611a25e8'
                    }
                    'create-sysevent_queue': {
                        table: 'sys_scope_privilege'
                        id: 'aeb3d874099e448dab22bc527bd98b0b'
                        deleted: true
                    }
                    'event-run-stage': {
                        table: 'sysevent_register'
                        id: '816ecc9619044745860ebc8aa1f69864'
                    }
                    'fonts/jetbrains-mono-latin-400-normal.woff2': {
                        table: 'sys_ux_theme_asset'
                        id: '28c0e1ffe39747fca51f51ec8a07c4ab'
                    }
                    'fonts/jetbrains-mono-latin-700-normal.woff2': {
                        table: 'sys_ux_theme_asset'
                        id: '40afb27506994cc7b62d035de1f23158'
                    }
                    'fonts/unbounded-latin-400-normal.woff2': {
                        table: 'sys_ux_theme_asset'
                        id: '26730ff8ae2d4023af2ef98ad9879b23'
                    }
                    'fonts/unbounded-latin-700-normal.woff2': {
                        table: 'sys_ux_theme_asset'
                        id: '8f0ab0ef48b249748a8f539239a6b3e9'
                    }
                    'fonts/unbounded-latin-ext-400-normal.woff2': {
                        table: 'sys_ux_theme_asset'
                        id: '32207f0fb0614a60b96a2935d76bd232'
                    }
                    'fonts/unbounded-latin-ext-700-normal.woff2': {
                        table: 'sys_ux_theme_asset'
                        id: '24c5b88ac8774438a5c995a6409d1b13'
                    }
                    'job-purge': {
                        table: 'sysauto_script'
                        id: 'af467d773cb248328d35da2d625cd7e4'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: 'a994cdf515064fafa13daeb1513ffcee'
                    }
                    'prop-endpoint': {
                        table: 'sys_properties'
                        id: '5471b868332d4aa4bd6a81a950357b46'
                    }
                    'prop-github': {
                        table: 'sys_properties'
                        id: '570a8d2365e84c23a15669114f9a5c18'
                    }
                    'prop-max-month': {
                        table: 'sys_properties'
                        id: '6fa1feaf8b4149969b7632c77cfda105'
                    }
                    'prop-max-rows': {
                        table: 'sys_properties'
                        id: '590fed78e3e444569caed02f2f2d8799'
                    }
                    'prop-max-scripts': {
                        table: 'sys_properties'
                        id: '104b73bc75814059b14a48239b714833'
                    }
                    'prop-min-era': {
                        table: 'sys_properties'
                        id: 'aa5baa8a86a94b8fa2dee4b978ee02ef'
                    }
                    'prop-min-share': {
                        table: 'sys_properties'
                        id: '6515c43dd2694f5daba038ac7eaeb783'
                    }
                    'prop-release': {
                        table: 'sys_properties'
                        id: '73b00d4d5929400e864854db3089db8c'
                    }
                    'prop-retention': {
                        table: 'sys_properties'
                        id: '000b0e0cd4f7482ea6e526ad869c6843'
                    }
                    'prop-share-url': {
                        table: 'sys_properties'
                        id: 'f52dc5e5583f4cf5896deb7934a11f87'
                    }
                    'prop-shipped': {
                        table: 'sys_properties'
                        id: '6782e88a6b944e888075ac277d2b294f'
                    }
                    'prop-timeout': {
                        table: 'sys_properties'
                        id: '4422fd142d954e0d81aad7192d15fd74'
                    }
                    'prop-year': {
                        table: 'sys_properties'
                        id: '7172ffe8f5f642528114433073a05967'
                    }
                    'queue-runner': {
                        table: 'sysevent_queue'
                        id: '24e64581b09e45cb922d346230094b10'
                    }
                    'read-Symbol(Now.UNRESOLVED)': {
                        table: 'sys_scope_privilege'
                        id: 'fa6dcba3da9d42788aa3c43e182b0735'
                        deleted: true
                    }
                    'read-sys_metadata': {
                        table: 'sys_scope_privilege'
                        id: 'a2e1ff6cc72949dda1055527578b8794'
                    }
                    'read-sys_scope': {
                        table: 'sys_scope_privilege'
                        id: '3b101c456cc1401a8cdc5be258dd4d13'
                    }
                    'read-sys_script': {
                        table: 'sys_scope_privilege'
                        id: 'ad6f0c177bec43bbbb7d09ca42f77d4c'
                    }
                    'read-sys_script_client': {
                        table: 'sys_scope_privilege'
                        id: '6ae09217a6d0443aa812803ba2de194f'
                    }
                    'read-sys_script_include': {
                        table: 'sys_scope_privilege'
                        id: '66cc1efb60f848cd958d9d16ad9380db'
                    }
                    'read-sys_ui_action': {
                        table: 'sys_scope_privilege'
                        id: 'e5f535ea07424df5a677de797e8fafe6'
                    }
                    'read-sys_update_set': {
                        table: 'sys_scope_privilege'
                        id: '0a233cd864384d219afa93f2671db2c1'
                    }
                    'read-sys_upgrade_history': {
                        table: 'sys_scope_privilege'
                        id: '1f8960b696d04b5c875d79b6e52f3d8a'
                    }
                    'read-sysauto_script': {
                        table: 'sys_scope_privilege'
                        id: '06a043b1de3d47b3bbd69935fdb11282'
                    }
                    'read-sysevent': {
                        table: 'sys_scope_privilege'
                        id: '04806d18323d43be822b3a049c5396ca'
                        deleted: true
                    }
                    'read-sysevent_queue': {
                        table: 'sys_scope_privilege'
                        id: '4abb406b2b8349e283b9e55353f2b5ed'
                    }
                    'read-sysevent_register': {
                        table: 'sys_scope_privilege'
                        id: '6bc42585e20744c7a1b41451f140927a'
                    }
                    'rest-api-recap': {
                        table: 'sys_ws_definition'
                        id: '0ffb738e6eca445ebe23b0c316d58b06'
                    }
                    'rest-api-version-1': {
                        table: 'sys_ws_version'
                        id: '2aa2727aacec4642afa8103a3e5fae07'
                    }
                    'route-cancel': {
                        table: 'sys_ws_operation'
                        id: '59e4e59f0f0c47109be9ee0871cbb529'
                    }
                    'route-constellation': {
                        table: 'sys_ws_operation'
                        id: '701caef39af6486d98317ebc82449b87'
                    }
                    'route-delete-local': {
                        table: 'sys_ws_operation'
                        id: 'baae3651912a4ad883b1cdc3da82888f'
                    }
                    'route-delete-shared': {
                        table: 'sys_ws_operation'
                        id: 'bea9df31498d4f05bd2d39488d961648'
                    }
                    'route-match': {
                        table: 'sys_ws_operation'
                        id: '1a9dae5e7bda46d3b5bab20e53f840cb'
                    }
                    'route-preflight': {
                        table: 'sys_ws_operation'
                        id: '08f1c053afbf47f78bbbf2eb58474da8'
                    }
                    'route-resume': {
                        table: 'sys_ws_operation'
                        id: '92c61795fbc24ddd8d6eb0cce6176f26'
                    }
                    'route-share': {
                        table: 'sys_ws_operation'
                        id: '4363d56b15fc4acf9e9b46877be2d7fb'
                    }
                    'route-start': {
                        table: 'sys_ws_operation'
                        id: '99bf0f0abf1d408986074a20238db07d'
                    }
                    'route-state': {
                        table: 'sys_ws_operation'
                        id: 'db4c606c735c4cfb909edc733d80627d'
                    }
                    'route-token': {
                        table: 'sys_ws_operation'
                        id: '320a1c8649184c17b25519ed61f001ac'
                    }
                    'route-twinsies-seen': {
                        table: 'sys_ws_operation'
                        id: 'a13b3d8f272d4c56af197ef9a52dda15'
                    }
                    'route-visibility': {
                        table: 'sys_ws_operation'
                        id: 'fa8f685ee5e5469f87ff2001e0c00f11'
                    }
                    'script-action-run-stage': {
                        table: 'sysevent_script_action'
                        id: '71f3c32b832543d5a15f5f6654a36e5e'
                    }
                    src_server_api_ts: {
                        table: 'sys_module'
                        id: '5809125271504cd79fede3933394a88c'
                    }
                    src_server_config_archetypes_ts: {
                        table: 'sys_module'
                        id: '7452aea956424c05b6255f450e5bf6b2'
                    }
                    src_server_contract_classify_js: {
                        table: 'sys_module'
                        id: '53758795896f4d889bc733ce46a5512a'
                    }
                    src_server_contract_index_js: {
                        table: 'sys_module'
                        id: '1817663188d2454a9b95c7bb261d05bf'
                    }
                    src_server_contract_payload_js: {
                        table: 'sys_module'
                        id: '4efb75bbafa04ea69a00ba52e1454e75'
                    }
                    'src_server_contract_payload-schema_js': {
                        table: 'sys_module'
                        id: '57e360fceff34fd083f499b422447897'
                    }
                    src_server_contract_taxonomy_js: {
                        table: 'sys_module'
                        id: '5faf59860794415fb7f82f5c181df776'
                    }
                    src_server_contract_validate_js: {
                        table: 'sys_module'
                        id: '4f9694222d1e45cc834cf65e6915c31f'
                    }
                    src_server_contract_vector_js: {
                        table: 'sys_module'
                        id: 'a5eeae47653c4340aec8f6c02b003a2b'
                    }
                    src_server_contract_wordlists_js: {
                        table: 'sys_module'
                        id: 'c01675ebab8049bebd38a63911730d28'
                    }
                    src_server_engine_ts: {
                        table: 'sys_module'
                        id: 'a4e23a9f21fc4b99a94a72441caba271'
                    }
                    src_server_lib_analysis_ts: {
                        table: 'sys_module'
                        id: '116af5d67712439eac44f390958d3243'
                    }
                    src_server_lib_assemble_ts: {
                        table: 'sys_module'
                        id: 'ab1cbf03aa454578bc4b2b89c8334b03'
                    }
                    src_server_lib_context_ts: {
                        table: 'sys_module'
                        id: 'b813f115b26a46798b4ff068a52a6727'
                    }
                    'src_server_lib_payload-builder_ts': {
                        table: 'sys_module'
                        id: '80df06d692f0445bb6af68ca781a3ea5'
                    }
                    'src_server_lib_plain-count_ts': {
                        table: 'sys_module'
                        id: '8bdb3b3f8c024c21abf97f212eb8aa27'
                    }
                    src_server_lib_props_ts: {
                        table: 'sys_module'
                        id: '07cb93de18c94f3ebbc1775eb9faf94f'
                    }
                    'src_server_lib_run-store_ts': {
                        table: 'sys_module'
                        id: '8191758bc33e4fdaae6738929336c0b5'
                    }
                    src_server_lib_shipped_ts: {
                        table: 'sys_module'
                        id: '26ff6d5a3cd648cb971b3968a4af9969'
                    }
                    src_server_lib_time_ts: {
                        table: 'sys_module'
                        id: '665ee02d3d3c437c86dc0dd2b269f57b'
                    }
                    src_server_lib_types_ts: {
                        table: 'sys_module'
                        id: 'fe2c12c3cd3e417e8cc9fb4f40109d36'
                    }
                    src_server_preflight_ts: {
                        table: 'sys_module'
                        id: 'aaea36b3378b4c08a4a3a6d4d66a7408'
                    }
                    src_server_purge_ts: {
                        table: 'sys_module'
                        id: '6d085f43311a475abf72b1e6a45014b9'
                    }
                    src_server_stages_assemble_ts: {
                        table: 'sys_module'
                        id: '607003e4e7bd4d799c6f3c474f0380df'
                    }
                    'src_server_stages_code-habits_ts': {
                        table: 'sys_module'
                        id: '1d97252448a2469a960497a08e0b18e8'
                    }
                    'src_server_stages_low-code_ts': {
                        table: 'sys_module'
                        id: '4cd44ad0ed924566b72df0e2104e626e'
                    }
                    src_server_stages_prepare_ts: {
                        table: 'sys_module'
                        id: 'c10d5640eb7742fdb2e62cf75d8867e1'
                    }
                    src_server_stages_scan_ts: {
                        table: 'sys_module'
                        id: '0c06538cfbb5468b8234531c2108a8ed'
                    }
                    'src_server_stages_update-sets_ts': {
                        table: 'sys_module'
                        id: 'ddc7086e852540639c8c76f2b6b8aeab'
                    }
                    'src_server_worker-client_ts': {
                        table: 'sys_module'
                        id: 'a62c4d599f674cadb430bd5bd0069ee2'
                    }
                    'x_snc_bldrecap/robot/celebrate.webp': {
                        table: 'db_image'
                        id: '17f5871c25bf4e34a98913da51e6c6ec'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/crowd.webp': {
                        table: 'db_image'
                        id: '61650196f2bb42288c11c3f3d122a838'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/hats.webp': {
                        table: 'db_image'
                        id: '897c98cb1c354127934c5a61913fcccf'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/headphones.webp': {
                        table: 'db_image'
                        id: 'd412cdd5a657462a9ff7172a385312cb'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/laptop.webp': {
                        table: 'db_image'
                        id: 'c4a6428eaa0b4d0684760800cddd9ff4'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/lonely.webp': {
                        table: 'db_image'
                        id: 'fc259019aff1485994a18b86bc852d97'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/morning.webp': {
                        table: 'db_image'
                        id: '2fdea189a5d645c8aa51f183b9a76009'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/night.webp': {
                        table: 'db_image'
                        id: 'e029b0841e074ffeacea6168f8c9309b'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/run.webp': {
                        table: 'db_image'
                        id: 'deb19a9b12dd43d999331224f11f1472'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/shield.webp': {
                        table: 'db_image'
                        id: '0e74f3a2fff0404d81a51054b8606ed2'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/sleep.webp': {
                        table: 'db_image'
                        id: 'ee0e3fdf7f944fbc9b46900ed41befbd'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/telescope.webp': {
                        table: 'db_image'
                        id: 'd64c0ca8fd6d45fdb03aa523a26dc0a0'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/think.webp': {
                        table: 'db_image'
                        id: '3394b95bea064df794d9545d429a9fd3'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/twins.webp': {
                        table: 'db_image'
                        id: '5774056f97824174b02182b4489113f3'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/vinyl.webp': {
                        table: 'db_image'
                        id: '922226fd9e224995a651504bb0fbf627'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/wave.webp': {
                        table: 'db_image'
                        id: 'ebc5a236d9c04ef9809bc1a564f45645'
                        deleted: true
                    }
                    'x_snc_bldrecap/robot/weekend.webp': {
                        table: 'db_image'
                        id: 'd2b8b588e33b4381af780707d9b3364a'
                        deleted: true
                    }
                }
                composite: [
                    {
                        table: 'sys_dictionary'
                        id: '0011810aec9c4d879335a630f31bc641'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '07c8683b3307436781aa067dcdc3e1c7'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'twinsies_seen'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '09329fd008714af4b2bffe7f55295a83'
                        key: {
                            application_file: '62e92685614a43db843fdd58b99f195d'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '0d7f8e02a8c74577bce53b1920b46262'
                        key: {
                            sys_security_acl: '2cb1a4f7fe8045188a0a7f048002ba4d'
                            sys_user_role: {
                                id: 'e42f8c4db8c2480b93ef4467b6af6ea0'
                                key: {
                                    name: 'x_snc_bldrecap.user'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '19099f31637e48679e818acaaf358bba'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice_set'
                        id: '1fe2d98d94844b95bcb09ef5cf855b6a'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '215982d4f9684b2eb6727f332c48e8b2'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'progress_percent'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '23f878601a304703b7789fff2fb62a0a'
                        key: {
                            name: 'x_snc_bldrecap/main'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '2b7b99ab5d0b4bbd811929b2ca3aecc0'
                        deleted: true
                        key: {
                            application_file: '98a4254a6a6f4004a894a2e04ba9920b'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '2c01b700cec6431cb1411541f817a331'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            value: 'queued'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '2e511d0976cc456d8d22347e1e6edf66'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            value: 'complete'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '2ea1bf201d6e42d6a4637dcf6a0c586d'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'NULL'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '2faaeab471524990b5517d95f69f6c82'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'results'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '2fda5cef52184655a7efe90421269b1d'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'stage_log'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_ui_page'
                        id: '364ad98a1cb3471db71bee0e735225f9'
                        key: {
                            endpoint: 'x_snc_bldrecap_recap.do'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '3dd7558635384bff8d59fab5b24a2d33'
                        key: {
                            sys_security_acl: '18d0e1cd3e514fc0a4a754b33e1a5111'
                            sys_user_role: {
                                id: 'e42f8c4db8c2480b93ef4467b6af6ea0'
                                key: {
                                    name: 'x_snc_bldrecap.user'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '441cd73fea4d46a9a09716a132268780'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'stage_log'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '462231371cbe4eddacac211e89c290b0'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'NULL'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '49d5fa9abec34c80ad711ca67a178005'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'twinsies_seen'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '4ebfc14fb3644c6d84b20bb0d2cfa10b'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            value: 'cancelled'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '4f8cb51661694c68bad4b5a2e1e89225'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'purge_after'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '50640665e0d84bddb3ba9df47eef7e0c'
                        key: {
                            sys_security_acl: 'b2adffc6844d48588cb385fb9d1e1897'
                            sys_user_role: {
                                id: 'e42f8c4db8c2480b93ef4467b6af6ea0'
                                key: {
                                    name: 'x_snc_bldrecap.user'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '5106935839a84cc2b0aa1bc8b234480c'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'user'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '5621a976bdb641fca73cb18e1413287d'
                        deleted: true
                        key: {
                            application_file: 'db703a76097043e7ac2c5cc88cf2c13e'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '59a5de4863c642d7a03d98c4530d6c8c'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'payload'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '62e92685614a43db843fdd58b99f195d'
                        key: {
                            name: 'x_snc_bldrecap/main.js.map'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '6f0a012804c54bd3b988aae727927028'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'completed_at'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '717b22bfc44842d6ba588cc8e8fe7bd7'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'share_token'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '7492628946da4ac496d53a7cf6b69739'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'share_token'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '74d065d6aa1a4b5b89e7108c4b235d1a'
                        key: {
                            name: 'x_snc_bldrecap/vendor-react-dom--55da69dc'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '7b25a643e44e4ff59bbe5b48cf809082'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'purge_after'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '7b67dd51643c4d23afd525b32ec4f8ac'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'error_message'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '7d25a4d93d6d4356b4f6a3caa795966c'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            value: 'failed'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '7e12c9af46b9444ca22a688909bafcd4'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'progress_percent'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '7fa5d91e0f2c4947b4b54f0fb013667d'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'started_at'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '82254fef769b46298c8634f68828f7dc'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'last_match_checked_at'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '8430d5cf000c4542bb85b20993c9b0e2'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            value: 'purged'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '888dfd40a90c446cadaef508d7a96c67'
                        key: {
                            application_file: '74d065d6aa1a4b5b89e7108c4b235d1a'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '914eb8b6b0b54af8abbbfcd8a4a00a6a'
                        key: {
                            sys_security_acl: 'e921a10c0cd04704b3b0f82cbc567f3c'
                            sys_user_role: {
                                id: 'e42f8c4db8c2480b93ef4467b6af6ea0'
                                key: {
                                    name: 'x_snc_bldrecap.user'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '973e63305d3a4c84bd2f5190b85d81df'
                        key: {
                            name: 'x_snc_bldrecap/vendor-react-dom--55da69dc.js.map'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '98363b4860034a7999aa33043c799daa'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'last_match'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '98a4254a6a6f4004a894a2e04ba9920b'
                        deleted: true
                        key: {
                            name: 'x_snc_bldrecap/vendor-react-dom--7ff6a980.js.map'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '9c6e7e2f121b4cfd9e6f1e547aa7421f'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'payload'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: 'a393488c672d4cfdab5219b4a7845d27'
                        key: {
                            application_file: '23f878601a304703b7789fff2fb62a0a'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact'
                        id: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        key: {
                            name: 'x_snc_bldrecap_recap.do - BYOUI Files'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'ad61b59b20294601895d2065a06668e9'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'show_code'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'adc2a62577174abaa49e88556cbd2f80'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'share_opt_in'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: 'b2aa351f51ce4110988f9132e7e241fc'
                        key: {
                            application_file: '364ad98a1cb3471db71bee0e735225f9'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'b2c049b9cc6949f2b12460b83e0b720b'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'show_code'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: 'b64b4897243b4110a6379d390d5f75e5'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'status'
                            value: 'running'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'c564441178ba4800b66fe381b6b69b5e'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'error_message'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'ce6efb576b0a46d88ea4cca0453db8b5'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'year'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'cef59f5d316d4878a1feda2a2ec14867'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'year'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'cf7cd8a709b243039671c2093e85a681'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'last_match'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'd4c58f0430a34a558c2a470a35fc5bd8'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'user'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'd7e81d651bab4747854dfa1c594b367b'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'current_stage'
                        }
                    },
                    {
                        table: 'sys_db_object'
                        id: 'da632c59b9fa4cc897c77395a89db006'
                        key: {
                            name: 'x_snc_bldrecap_run'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: 'db703a76097043e7ac2c5cc88cf2c13e'
                        deleted: true
                        key: {
                            name: 'x_snc_bldrecap/vendor-react-dom--7ff6a980'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'dc65bdeb3382466195d17ca0f7817b6b'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'share_opt_in'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'df35db88db0940f49ce0e5fa9c88a661'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'results'
                        }
                    },
                    {
                        table: 'sys_user_role'
                        id: 'e42f8c4db8c2480b93ef4467b6af6ea0'
                        key: {
                            name: 'x_snc_bldrecap.user'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: 'e7be135421a94fe98d6a08ab5f53658e'
                        key: {
                            sys_security_acl: 'abc68b05f0974d488c671f36c388e7e1'
                            sys_user_role: {
                                id: 'e42f8c4db8c2480b93ef4467b6af6ea0'
                                key: {
                                    name: 'x_snc_bldrecap.user'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'eb20b4702a9b402aa67f59a24f00eafb'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'started_at'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: 'ed893f0cfee949afbb0596c571d76189'
                        key: {
                            application_file: '973e63305d3a4c84bd2f5190b85d81df'
                            source_artifact: 'ab7c4c1c8e204287a1a559c0b1e59d24'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'f2be7b9f76cb4794990562ae11013850'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'twin_code'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'f32b5d58a37549138cef8c84dc8ad62e'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'current_stage'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'f57506b53ff3420587ce5bbf5c65bb04'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'completed_at'
                        }
                    },
                    {
                        table: 'ua_table_licensing_config'
                        id: 'f6388ec0b22441eb973e057b764d0436'
                        key: {
                            name: 'x_snc_bldrecap_run'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'f7faac9f47dc45b3b58a0d66b2417271'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'twin_code'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'fdc328c47fea4c18befc6954edb50222'
                        key: {
                            name: 'x_snc_bldrecap_run'
                            element: 'last_match_checked_at'
                        }
                    },
                ]
            }
        }
    }
}
